/** Caller invokes this only after PDF generation succeeds. */
export function pdfObservationKey(consent:boolean|undefined,id:string|null|undefined) {
 if(consent !== true || typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;
 return `worksheet-pdf:${id}`;
}
