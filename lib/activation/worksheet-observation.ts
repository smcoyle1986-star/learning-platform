/** Only an authenticated successful creation with consent is an outcome. */
export function shouldRecordNewWorksheet(input:{worksheetId?:string|null;consent?:boolean;origin:string|null;expectedOrigin:string}) {
 return !input.worksheetId && input.consent === true && input.origin === input.expectedOrigin;
}
