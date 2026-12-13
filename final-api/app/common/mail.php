<?php
declare(strict_types=1);

/**
 * Load mail configuration from mail_config.local.php if present,
 * otherwise fall back to environment variables.
 */
function mail_config(): array
{
    $defaults = [
        'smtp_host' => (string) (getenv('MAIL_SMTP_HOST') ?: ''),
        'smtp_port' => (int) (getenv('MAIL_SMTP_PORT') ?: 587),
        'smtp_encryption' => strtolower(trim((string) (getenv('MAIL_SMTP_ENCRYPTION') ?: 'tls'))),
        'smtp_user' => (string) (getenv('MAIL_SMTP_USER') ?: ''),
        'smtp_pass' => (string) (getenv('MAIL_SMTP_PASS') ?: ''),
        'from_email' => (string) (getenv('MAIL_FROM_EMAIL') ?: ''),
        'from_name' => (string) (getenv('MAIL_FROM_NAME') ?: 'Quản lý Thư viện'),
        'frontend_url' => (string) (getenv('APP_FRONTEND_URL') ?: 'http://localhost:5173'),
    ];

    $localConfigPath = __DIR__ . '/mail_config.local.php';
    if (is_file($localConfigPath)) {
        $loaded = require $localConfigPath;
        if (is_array($loaded)) {
            $defaults = array_merge($defaults, $loaded);
        }
    }

    $defaults['smtp_host'] = trim((string) ($defaults['smtp_host'] ?? ''));
    $defaults['smtp_port'] = (int) ($defaults['smtp_port'] ?? 587);
    $defaults['smtp_encryption'] = strtolower(trim((string) ($defaults['smtp_encryption'] ?? 'tls')));
    $defaults['smtp_user'] = (string) ($defaults['smtp_user'] ?? '');
    $defaults['smtp_pass'] = (string) ($defaults['smtp_pass'] ?? '');
    $defaults['from_email'] = trim((string) ($defaults['from_email'] ?? ''));
    $defaults['from_name'] = trim((string) ($defaults['from_name'] ?? 'Quản lý Thư viện'));
    $defaults['frontend_url'] = rtrim(trim((string) ($defaults['frontend_url'] ?? 'http://localhost:5173')), '/');

    if ($defaults['frontend_url'] === '') {
        $defaults['frontend_url'] = 'http://localhost:5173';
    }

    return $defaults;
}

/**
 * Return the configured frontend base URL without a trailing slash.
 */
function mail_app_frontend_url(): string
{
    return rtrim((string) (mail_config()['frontend_url'] ?? 'http://localhost:5173'), '/');
}

/**
 * Write the full buffer to a stream socket.
 *
 * @param resource $socket
 */
function mail_smtp_write($socket, string $data): bool
{
    $total = strlen($data);
    $written = 0;
    while ($written < $total) {
        $chunk = @fwrite($socket, substr($data, $written));
        if ($chunk === false || $chunk === 0) {
            return false;
        }
        $written += $chunk;
    }
    return true;
}

/**
 * Read a single or multi-line SMTP response and return [code, rawText].
 *
 * @param resource $socket
 */
function mail_smtp_read_response($socket): ?array
{
    $response = '';
    $code = 0;

    while (!feof($socket)) {
        $line = @fgets($socket, 2048);
        if ($line === false) {
            return null;
        }
        $response .= $line;
        $trimmed = rtrim($line, "\r\n");
        if (strlen($trimmed) >= 3 && ctype_digit(substr($trimmed, 0, 3))) {
            $code = (int) substr($trimmed, 0, 3);
            if (strlen($trimmed) === 3 || $trimmed[3] === ' ') {
                return [$code, $response];
            }
        }
    }

    return null;
}

/**
 * Send an SMTP command and validate the response code.
 *
 * @param resource $socket
 * @param int[] $expectedCodes
 */
function mail_smtp_expect($socket, string $command, array $expectedCodes, string $stepLabel, string $host, int $port): bool
{
    if (!mail_smtp_write($socket, $command . "\r\n")) {
        error_log(sprintf('[mail] SMTP write failed at %s (%s:%d).', $stepLabel, $host, $port));
        return false;
    }

    $reply = mail_smtp_read_response($socket);
    if ($reply === null) {
        error_log(sprintf('[mail] SMTP read failed at %s (%s:%d).', $stepLabel, $host, $port));
        return false;
    }

    [$code] = $reply;
    if (!in_array($code, $expectedCodes, true)) {
        error_log(sprintf('[mail] Unexpected SMTP reply %d at %s (%s:%d).', $code, $stepLabel, $host, $port));
        return false;
    }

    return true;
}

/**
 * Send a plain-text UTF-8 email over SMTP using pure PHP sockets.
 */
function mail_send(string $toEmail, string $subject, string $body): bool
{
    $config = mail_config();
    $host = $config['smtp_host'];
    $port = $config['smtp_port'];
    $encryption = $config['smtp_encryption'];
    $smtpUser = $config['smtp_user'];
    $smtpPass = $config['smtp_pass'];
    $fromEmail = $config['from_email'];
    $fromName = $config['from_name'];

    $toEmail = trim($toEmail);
    if ($host === '' || $fromEmail === '' || $port <= 0) {
        error_log('[mail] Missing required SMTP configuration (smtp_host, smtp_port, or from_email).');
        return false;
    }

    if (!in_array($encryption, ['tls', 'ssl', 'none'], true)) {
        error_log(sprintf('[mail] Unsupported SMTP encryption mode "%s".', $encryption));
        return false;
    }

    if (
        str_contains($toEmail, "\r") || str_contains($toEmail, "\n") ||
        str_contains($fromEmail, "\r") || str_contains($fromEmail, "\n") ||
        filter_var($toEmail, FILTER_VALIDATE_EMAIL) === false ||
        filter_var($fromEmail, FILTER_VALIDATE_EMAIL) === false
    ) {
        error_log('[mail] Invalid sender or recipient email address.');
        return false;
    }

    $remote = ($encryption === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'allow_self_signed' => false,
        ],
    ]);

    $errno = 0;
    $errstr = '';
    $socket = @stream_socket_client($remote, $errno, $errstr, 10.0, STREAM_CLIENT_CONNECT, $context);
    if ($socket === false) {
        error_log(sprintf('[mail] SMTP connection failed to %s:%d (errno=%d: %s).', $host, $port, $errno, $errstr));
        return false;
    }

    stream_set_timeout($socket, 10);

    try {
        $greeting = mail_smtp_read_response($socket);
        if ($greeting === null || $greeting[0] !== 220) {
            $code = $greeting !== null ? $greeting[0] : 0;
            error_log(sprintf('[mail] Invalid SMTP greeting (%d) from %s:%d.', $code, $host, $port));
            return false;
        }

        $ehloHost = gethostname();
        if (!is_string($ehloHost) || $ehloHost === '' || preg_match('/^[A-Za-z0-9.-]+$/', $ehloHost) !== 1) {
            $ehloHost = 'localhost';
        }

        if (!mail_smtp_expect($socket, 'EHLO ' . $ehloHost, [250], 'EHLO', $host, $port)) {
            if (!mail_smtp_expect($socket, 'HELO ' . $ehloHost, [250], 'HELO', $host, $port)) {
                return false;
            }
        }

        if ($encryption === 'tls') {
            if (!mail_smtp_expect($socket, 'STARTTLS', [220], 'STARTTLS', $host, $port)) {
                return false;
            }

            $cryptoMethod = STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT;
            $cryptoEnabled = @stream_socket_enable_crypto($socket, true, $cryptoMethod);
            if ($cryptoEnabled !== true) {
                error_log(sprintf('[mail] Failed to enable TLS encryption for %s:%d.', $host, $port));
                return false;
            }

            if (!mail_smtp_expect($socket, 'EHLO ' . $ehloHost, [250], 'EHLO-TLS', $host, $port)) {
                if (!mail_smtp_expect($socket, 'HELO ' . $ehloHost, [250], 'HELO-TLS', $host, $port)) {
                    return false;
                }
            }
        }

        if ($smtpUser !== '' || $smtpPass !== '') {
            if (!mail_smtp_expect($socket, 'AUTH LOGIN', [334], 'AUTH LOGIN', $host, $port)) {
                return false;
            }
            if (!mail_smtp_expect($socket, base64_encode($smtpUser), [334], 'AUTH USER', $host, $port)) {
                return false;
            }
            if (!mail_smtp_expect($socket, base64_encode($smtpPass), [235], 'AUTH PASS', $host, $port)) {
                return false;
            }
        }

        if (!mail_smtp_expect($socket, 'MAIL FROM:<' . $fromEmail . '>', [250], 'MAIL FROM', $host, $port)) {
            return false;
        }
        if (!mail_smtp_expect($socket, 'RCPT TO:<' . $toEmail . '>', [250], 'RCPT TO', $host, $port)) {
            return false;
        }
        if (!mail_smtp_expect($socket, 'DATA', [354], 'DATA', $host, $port)) {
            return false;
        }

        $cleanSubject = str_replace(["\r", "\n"], ' ', $subject);
        $encodedSubject = '=?UTF-8?B?' . base64_encode($cleanSubject) . '?=';
        $cleanFromName = str_replace(["\r", "\n"], ' ', $fromName);
        $fromHeader = $cleanFromName !== ''
            ? '=?UTF-8?B?' . base64_encode($cleanFromName) . '?= <' . $fromEmail . '>'
            : '<' . $fromEmail . '>';

        $normalizedBody = str_replace(["\r\n", "\r"], "\n", $body);
        $normalizedBody = str_replace("\n", "\r\n", $normalizedBody);
        $stuffedBody = (string) preg_replace('/^\./m', '..', $normalizedBody);

        $headers = [
            'Date: ' . gmdate('D, d M Y H:i:s +0000'),
            'From: ' . $fromHeader,
            'To: <' . $toEmail . '>',
            'Subject: ' . $encodedSubject,
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: 8bit',
        ];

        $message = implode("\r\n", $headers) . "\r\n\r\n" . $stuffedBody . "\r\n.\r\n";
        if (!mail_smtp_write($socket, $message)) {
            error_log(sprintf('[mail] SMTP write failed while sending message body (%s:%d).', $host, $port));
            return false;
        }

        $dataReply = mail_smtp_read_response($socket);
        if ($dataReply === null || $dataReply[0] !== 250) {
            $code = $dataReply !== null ? $dataReply[0] : 0;
            error_log(sprintf('[mail] SMTP server rejected message data with code %d (%s:%d).', $code, $host, $port));
            return false;
        }

        mail_smtp_expect($socket, 'QUIT', [221], 'QUIT', $host, $port);
        return true;
    } finally {
        fclose($socket);
    }
}
