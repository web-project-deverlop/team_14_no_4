<?php
declare(strict_types=1);

/**
 * Doc quy dinh muon/gia han theo loai ban doc (users.type) tu bang loan_rules.
 *
 * @return array{user_type: int, max_books: int, loan_days: int, renew_days: int, max_renew: int}
 */
function loan_rule_get_by_user_type(PDO $pdo, int $userType): array
{
    $stmt = $pdo->prepare(
        'SELECT user_type, max_books, loan_days, renew_days, max_renew'
        . ' FROM loan_rules'
        . ' WHERE user_type = :user_type'
        . ' LIMIT 1'
    );
    $stmt->bindValue(':user_type', $userType, PDO::PARAM_INT);
    $stmt->execute();
    $row = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($row !== false) {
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
 * Ten loai ban doc theo ma users.type.
 */
function loan_rule_user_type_label(int $userType): string
{
    return $userType === 1 ? 'Giáo viên' : 'Sinh viên';
}

/**
 * Tinh han tra mac dinh / toi da = ngay hom nay + loan_days.
 */
function loan_rule_default_due_date(string $today, int $loanDays): string
{
    return (new DateTimeImmutable($today))
        ->modify('+' . $loanDays . ' days')
        ->format('Y-m-d');
}

/**
 * Dem tong phieu dang muon va so phieu qua han cua mot ban doc tai ngay $today.
 *
 * @return array{open_loans: int, overdue_loans: int}
 */
function loan_rule_count_user_open_loans(PDO $pdo, int $userId, string $today): array
{
    $stmt = $pdo->prepare(
        'SELECT'
        . ' COUNT(*) AS open_loans,'
        . ' COALESCE(SUM(CASE WHEN return_plan_date < :today THEN 1 ELSE 0 END), 0) AS overdue_loans'
        . ' FROM book_transactions'
        . ' WHERE user_id = :user_id AND return_actual_date IS NULL'
    );
    $stmt->bindValue(':today', $today, PDO::PARAM_STR);
    $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
    $stmt->execute();
    $row = $stmt->fetch(PDO::FETCH_ASSOC);

    return [
        'open_loans' => $row !== false ? (int) $row['open_loans'] : 0,
        'overdue_loans' => $row !== false ? (int) $row['overdue_loans'] : 0,
    ];
}

/**
 * Kiem tra dieu kien gia han cua mot phieu muon (dung chung cho No12 Admin & No18 Ban doc).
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

    $currentDueDate = (string) ($tx['return_plan_date'] ?? '');
    if ($currentDueDate === '' || $currentDueDate < $today) {
        return [
            'allowed' => false,
            'reason' => 'Phiếu mượn đã quá hạn, không thể gia hạn.',
            'new_return_plan_date' => null,
        ];
    }

    if ((int) ($tx['renew_count'] ?? 0) >= (int) $rule['max_renew']) {
        return [
            'allowed' => false,
            'reason' => 'Phiếu mượn đã đạt số lần gia hạn tối đa.',
            'new_return_plan_date' => null,
        ];
    }

    $renewDays = (int) $rule['renew_days'];
    $newReturnPlanDate = (new DateTimeImmutable($currentDueDate))
        ->modify('+' . $renewDays . ' days')
        ->format('Y-m-d');

    return [
        'allowed' => true,
        'reason' => '',
        'new_return_plan_date' => $newReturnPlanDate,
    ];
}
