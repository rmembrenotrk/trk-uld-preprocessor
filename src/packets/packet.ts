// Fields used by both Prox / Mesh packets
export interface Packet {
  id: string;
  ts: number;
  C: number;
  st: string;
  [key: string]: string | number | undefined;
}
