// Simple, accountant-friendly calculator logic (thousands separators)
export class Calculator {
  constructor(onChange) {
    this.onChange = onChange;
    this.reset();
  }
  reset() {
    this.cur = '0'; this.prev = null; this.op = null; this.fresh = false; this.expr = '';
    this.emit();
  }
  fmt(n) {
    if (!isFinite(n)) return 'Error';
    if (Math.abs(n) >= 1e12) return n.toExponential(5);
    const s = parseFloat(n.toPrecision(12)).toString();
    return s;
  }
  pretty(s) {
    if (s === 'Error' || s.includes('e')) return s;
    const neg = s.startsWith('-');
    const [i, d] = s.replace('-', '').split('.');
    const withCommas = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + withCommas + (d !== undefined ? '.' + d : '');
  }
  compute(a, b, op) {
    switch (op) {
      case '+': return a + b;
      case '−': return a - b;
      case '×': return a * b;
      case '÷': return b === 0 ? NaN : a / b;
      default: return b;
    }
  }
  press(k) {
    if (this.cur === 'Error' && k !== 'C') this.reset();
    if (k === '►') k = 'DEL';
    if (k === '00') { if (!this.fresh && this.cur !== '0') { this.press('0'); this.press('0'); } return; }
    if (/^[0-9]$/.test(k)) {
      if (this.fresh || this.cur === '0') { this.cur = k; this.fresh = false; }
      else if (this.cur.replace(/[-.]/g, '').length < 12) this.cur += k;
    } else if (k === '.') {
      if (this.fresh) { this.cur = '0.'; this.fresh = false; }
      else if (!this.cur.includes('.')) this.cur += '.';
    } else if ('+−×÷'.includes(k)) {
      if (this.op && this.prev !== null && !this.fresh) {
        this.prev = this.compute(this.prev, parseFloat(this.cur), this.op);
        this.cur = this.fmt(this.prev);
      } else {
        this.prev = parseFloat(this.cur);
      }
      this.op = k; this.fresh = true;
      this.expr = `${this.pretty(this.fmt(this.prev))} ${k}`;
    } else if (k === '=') {
      if (this.op && this.prev !== null) {
        const b = parseFloat(this.cur);
        const r = this.compute(this.prev, b, this.op);
        this.expr = `${this.pretty(this.fmt(this.prev))} ${this.op} ${this.pretty(this.fmt(b))} =`;
        this.cur = this.fmt(r);
        this.prev = null; this.op = null; this.fresh = true;
      }
    } else if (k === 'CE') {
      this.cur = '0'; this.fresh = false;
    } else if (k === '√') {
      this.cur = this.fmt(Math.sqrt(parseFloat(this.cur))); this.fresh = true;
    } else if (k === 'C') {
      return this.reset();
    } else if (k === '±') {
      if (this.cur !== '0') this.cur = this.cur.startsWith('-') ? this.cur.slice(1) : '-' + this.cur;
    } else if (k === '%') {
      // accountant style: 125000 × 18 % → 22,500
      const v = parseFloat(this.cur);
      this.cur = this.fmt(this.prev !== null && (this.op === '×' || this.op === '÷') ? v / 100 : this.prev !== null ? (this.prev * v) / 100 : v / 100);
    } else if (k === 'DEL') {
      if (!this.fresh) this.cur = this.cur.length > 1 ? this.cur.slice(0, -1) : '0';
      if (this.cur === '-') this.cur = '0';
    }
    this.emit();
  }
  emit() {
    let v = this.pretty(this.cur);
    if (v !== 'Error' && !v.includes('.')) v += '.';
    this.onChange(this.expr, v);
  }
}
