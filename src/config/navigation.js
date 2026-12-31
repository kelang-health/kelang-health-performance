// Sidebar groups. Every menu page belongs to exactly one group; a group with no visible page is hidden.
export const navGroups=[
 ['ภาพรวม',['overview','units','personnel']],
 ['ผลงานสุขภาพ',['area','service','heatmap','trend','compare','ncd','ncd-cycle','cancer','disease','cd']],
 ['การเงิน',['finance','spending-history','spending']],
 ['ข้อมูลอ้างอิง',['hdc-reports','quality','guide']],
 ['งานเจ้าหน้าที่',['staff','annual-entry','manage','kpi-admin']]
];
export function groupRoutes(routes){
 const byId=new Map(routes.map(r=>[r[0],r]));
 return navGroups.map(([label,ids])=>({label,routes:ids.map(id=>byId.get(id)).filter(Boolean)}));
}
