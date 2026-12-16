export type PixRecipient = {
  key: string;
  name: string;
  city: string;
};

const NAME_MAX_LENGTH = 25;
const CITY_MAX_LENGTH = 15;

function field(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, "0")}${value}`;
}

function toBrCodeText(text: string, maxLength: number): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim()
    .slice(0, maxLength);
}

function crc16(payload: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(payload)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildPixPayload({ key, name, city }: PixRecipient): string {
  const payload = [
    field("00", "01"),
    field("26", field("00", "br.gov.bcb.pix") + field("01", key.trim())),
    field("52", "0000"),
    field("53", "986"),
    field("58", "BR"),
    field("59", toBrCodeText(name, NAME_MAX_LENGTH)),
    field("60", toBrCodeText(city, CITY_MAX_LENGTH)),
    field("62", field("05", "***")),
  ].join("");

  const withCrcHeader = `${payload}6304`;
  return withCrcHeader + crc16(withCrcHeader);
}
