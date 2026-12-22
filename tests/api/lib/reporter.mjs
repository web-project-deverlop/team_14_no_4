/** Ghi kết quả từng kiểm tra; một kiểm tra hỏng không chặn các kiểm tra sau. */
export class Reporter {
  passed = 0;
  failures = [];
  #suite = '';

  startSuite(name) {
    this.#suite = name;
    console.log(`\n${name}`);
  }

  /** `detail` là response của API hoặc giá trị bất kỳ, chỉ in ra khi kiểm tra hỏng. */
  check(name, condition, detail) {
    if (condition) {
      this.passed++;
      console.log(`  ĐẠT   ${name}`);
      return;
    }
    this.failures.push(`${this.#suite} > ${name}`);
    console.log(`  HỎNG  ${name}`);
    if (detail !== undefined) console.log(`        ${describe(detail)}`);
  }

  equal(name, actual, expected) {
    this.check(name, actual === expected, { nhận: actual, mong_đợi: expected });
  }

  crash(error) {
    this.failures.push(`${this.#suite} > dừng giữa chừng: ${error.message}`);
    console.log(`  LỖI   ${error.stack}`);
  }

  summary() {
    console.log(`\n${this.passed} đạt, ${this.failures.length} không đạt`);
    for (const failure of this.failures) console.log(`  - ${failure}`);
  }
}

function describe(detail) {
  if (detail && typeof detail === 'object' && 'status' in detail && 'message' in detail) {
    const { status, message, errors } = detail;
    return JSON.stringify({ status, message, errors });
  }
  return JSON.stringify(detail);
}
