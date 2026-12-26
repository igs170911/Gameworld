/** 名字對到 [從哪裡開始, 多長, 幾秒] */
type Index = Readonly<Record<string, readonly [number, number, number]>>;

const HEADER = 4;

/** 所有錄好的聲音接在同一個檔案裡，前面是目錄。要用哪一段才切哪一段 */
export class Clips {
  private readonly index: Index;
  private readonly start: number;

  constructor(private readonly packed: ArrayBuffer) {
    const length = new DataView(packed).getUint32(0, true);
    const text = new TextDecoder().decode(new Uint8Array(packed, HEADER, length));
    this.index = JSON.parse(text) as Index;
    this.start = HEADER + length;
  }

  get names(): readonly string[] {
    return Object.keys(this.index);
  }

  /** 這段有幾秒；沒有這段就是 null */
  seconds(name: string): number | null {
    return this.index[name]?.[2] ?? null;
  }

  /** 壓縮過的那一段，還要解碼才能播 */
  cut(name: string): ArrayBuffer | null {
    const entry = this.index[name];
    if (!entry) return null;
    const [at, length] = entry;
    return this.packed.slice(this.start + at, this.start + at + length);
  }
}
