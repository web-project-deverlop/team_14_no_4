<?php
declare(strict_types=1);

/**
 * Lấy quy định mượn sách theo loại bạn đọc (user_type).
 * Fallback mặc định: user_type = 1 (Giảng viên) => 10/30/7/1, còn lại => 5/14/7/1.
 *
 * @return array{user_type: int, max_books: int, loan_days: int, renew_days: int, max_renew: int}
 */
function loan_rule_get_by_user_type(PDO $pdo, int $userType): array
{
    $stmt = $pdo->prepare(
        'SELECT user_type, max_books, loan_days, renew_days, max_renew
         FROM loan_rules
         WHERE user_type = :user_type
         LIMIT 1'
    );
    $stmt->execute([':user_type' => $userType]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($row) {
        return [
            'user_type' => (int) $row['user_type'],
            'max_books' => (int) $row['max_books'],
            'loan_days' => (int) $row['loan_days'],
            'renew_days' => (int) $row['renew_days'],
            'max_renew' => (int) $row['max_renew'],
        ];
    }

    if ($userType === 1) {
        return [
            'user_type' => 1,
            'max_books' => 10,
            'loan_days' => 30,
            'renew_days' => 7,
            'max_renew' => 1,
        ];
    }

    return [
        'user_type' => $userType,
        'max_books' => 5,
        'loan_days' => 14,
        'renew_days' => 7,
        'max_renew' => 1,
    ];
}

/**
 * Tính ngày hẹn trả mặc định dựa trên ngày hiện tại và số ngày được mượn.
 */
function loan_rule_default_due_date(string $today, int $loanDays): string
{
    return (new DateTimeImmutable($today))->modify("+{$loanDays} days")->format('Y-m-d');
}

/**
 * Kiểm tra điều kiện gia hạn phiếu mượn.
 *
 * @param array<string, mixed> $tx
 * @param array{user_type: int, max_books: int, loan_days: int, renew_days: int, max_renew: int} $rule
 * @return array{allowed: bool, reason: string, new_return_plan_date: ?string}
 */
function loan_rule_can_renew(array $tx, array $rule, string $today): array
{
    if (!empty($tx['return_actual_date'])) {
        return [
            'allowed' => false,
            'reason' => 'Phiếu mượn đã được trả, không thể gia hạn.',
            'new_return_plan_date' => null,
        ];
    }

    if ((string) $tx['return_plan_date'] < $today) {
        return [
            'allowed' => false,
            'reason' => 'Phiếu mượn đã quá hạn, không thể gia hạn.',
            'new_return_plan_date' => null,
        ];
    }

    if ((int) $tx['renew_count'] >= (int) $rule['max_renew']) {
        return [
            'allowed' => false,
            'reason' => 'Phiếu mượn đã đạt số lần gia hạn tối đa.',
            'new_return_plan_date' => null,
        ];
    }

    $renewDays = (int) $rule['renew_days'];
    $newReturnPlanDate = (new DateTimeImmutable((string) $tx['return_plan_date']))
        ->modify("+{$renewDays} days")
        ->format('Y-m-d');

    return [
        'allowed' => true,
        'reason' => '',
        'new_return_plan_date' => $newReturnPlanDate,
    ];
}
