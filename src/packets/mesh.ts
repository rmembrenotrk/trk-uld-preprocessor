// Get some fields from parent interface
import { Packet } from "./packet";

export interface UldMeshPacket extends Packet {
  G1: string;
  rid: string;
  type: string;
  clat?: number;
  clon?: number;
  rssi0: number;
}
