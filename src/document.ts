export class Document {
  private chars: string[] = [];

  get length(): number {
    return this.chars.length;
  }

  charAt(index: number): string {
    return this.chars[index] ?? "";
  }

  insert(index: number, text: string): void {
    const arr = Array.from(text);
    this.chars.splice(index, 0, ...arr);
  }

  delete(index: number, count = 1): void {
    this.chars.splice(index, count);
  }

  toText(): string {
    return this.chars.join("");
  }

  loadText(text: string): void {
    this.chars = Array.from(text);
  }
}
