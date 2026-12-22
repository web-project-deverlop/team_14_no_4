import net from 'node:net';

/**
 * Máy chủ SMTP giả: giữ mọi thư nhận được trong `messages` ({ to, subject, body }),
 * riêng người nhận bắt đầu bằng "fail" bị từ chối để kiểm tra nhánh gửi thư lỗi.
 */
export function startSmtpSink() {
  const sockets = new Set();
  const messages = [];
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    socket.setEncoding('utf8');

    let buffer = '';
    let readingBody = false;
    let to = '';
    let lines = [];
    socket.write('220 sink\r\n');
    socket.on('data', (text) => {
      buffer += text;
      let end;
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (readingBody) {
          if (line === '.') {
            readingBody = false;
            messages.push({ to, ...parseMessage(lines) });
            socket.write('250 ok\r\n');
          } else {
            lines.push(line.replace(/^\.\./, '.'));
          }
        } else if (/^DATA/i.test(line)) {
          readingBody = true;
          lines = [];
          socket.write('354 go ahead\r\n');
        } else if (/^QUIT/i.test(line)) {
          socket.end('221 bye\r\n');
        } else if (/^RCPT TO:<fail/i.test(line)) {
          socket.write('550 rejected\r\n');
        } else {
          to = /^RCPT TO:<([^>]*)>/i.exec(line)?.[1] ?? to;
          socket.write('250 ok\r\n');
        }
      }
    });
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({
        port: server.address().port,
        messages,
        close: () =>
          new Promise((done) => {
            for (const socket of sockets) socket.destroy();
            server.close(done);
          }),
      });
    });
  });
}

function parseMessage(lines) {
  const blank = lines.indexOf('');
  const subject = lines.slice(0, blank).find((line) => /^Subject:/i.test(line)) ?? '';
  const encoded = /=\?UTF-8\?B\?([^?]*)\?=/i.exec(subject)?.[1] ?? '';
  return {
    subject: Buffer.from(encoded, 'base64').toString('utf8'),
    body: lines.slice(blank + 1).join('\n'),
  };
}
