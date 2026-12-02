import type { AcquisitionRecord } from "./acquisition";
export function demographicMatches(record:Pick<AcquisitionRecord,"country"|"role">, country:string, role:string) {
 const match=(actual:string|null|undefined,selected:string)=>!selected || (actual ?? "").trim().toLocaleLowerCase() === selected.trim().toLocaleLowerCase();
 return match(record.country,country) && match(record.role,role);
}
