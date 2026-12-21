export function readGeometry(raw){try{return typeof raw==='string'?JSON.parse(raw):raw}catch{return null}}
export const statusColors={available:'#16b86e',booked:'#edb949',held:'#4b9edb',sold:'#697079',blocked:'#df706b'};
