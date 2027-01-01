const shapes={
 logIn:'<path d="M13 4h7v16h-7m-3-12 4 4-4 4m4-4H3"/>',
 logOut:'<path d="M11 4H4v16h7m3-12 4 4-4 4m4-4H9"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
 refresh:'<path d="M20 8a8 8 0 0 0-13.5-2.5L4 8m0-5v5h5m-5 8a8 8 0 0 0 13.5 2.5L20 16m0 5v-5h-5"/>',
 filterReset:'<path d="M3 4h18l-7 8v5l-4 3v-8L3 4Z"/><path d="m17 17 4 4m0-4-4 4"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 near:'<path d="m3 17 6-6 4 4 7-8m-5 0h5v5"/>',
 alert:'<path d="M11 4 3 18a1 1 0 0 0 1 1.5h16a1 1 0 0 0 1-1.5L13 4a1.15 1.15 0 0 0-2 0Z"/><path d="M12 9v4m0 3h.01"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
 missing:'<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
 dashboard:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18m-12 0v12"/>',
 clinic:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 6v6m-3-3h6M9 21v-5h6v5"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 5a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2"/>',
 user:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
 grid:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18"/>',
 file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
 compare:'<path d="M4 7h16m-4-4 4 4-4 4m4 6H4m4-4-4 4 4 4"/>',
 wallet:'<path d="M20 8H6a2 2 0 0 1 0-4h12v4M4 6v12a2 2 0 0 0 2 2h14V8"/><path d="M20 12h-5v4h5m-4-2h.01"/>',
 heart:'<path d="M20 5a4.5 4.5 0 0 0-6.4 0L12 6.6 10.4 5A4.5 4.5 0 0 0 4 11.4l8 8 8-8a4.5 4.5 0 0 0 0-6.4Z"/>',
 shield:'<path d="M12 22s7-3.5 7-10V6l-7-3-7 3v6c0 6.5 7 10 7 10Z"/><path d="m9 12 2 2 4-4"/>',
 case:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18m-9-2v4"/>',
 settings:'<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="var(--surface)"/><circle cx="16" cy="17" r="2" fill="var(--surface)"/>',
 home:'<path d="m3 10 9-7 9 7m-16-1v11h14V9m-9 11v-6h4v6"/>',
 community:'<path d="M3 21h18M5 21v-9h5v9m4 0V3h5v18M7 15h.01m9-8h.01m0 4h.01m0 4h.01"/>',
 kidney:'<path d="M9 4C5 4 3 7.5 3 11s2 8 5 8 3-2.5 2.5-4.5S9.5 12 11 11s1-7-2-7Zm6 0c4 0 6 3.5 6 7s-2 8-5 8-3-2.5-2.5-4.5S14.5 12 13 11s-1-7 2-7Z"/>',
 brain:'<path d="M12 5a3 3 0 0 0-5.5 1A3.5 3.5 0 0 0 4 12a3.5 3.5 0 0 0 3 5.5A3 3 0 0 0 12 19V5Zm0 0a3 3 0 0 1 5.5 1A3.5 3.5 0 0 1 20 12a3.5 3.5 0 0 1-3 5.5A3 3 0 0 1 12 19"/>',
 mind:'<path d="M4 4h16v12H9l-5 4Z"/><path d="M9 8.5h.01M15 8.5h.01M9 11.5c1.8 1.4 4.2 1.4 6 0"/>',
 lungs:'<path d="M12 4v8m0-1 3.5 2.5M12 11l-3.5 2.5M9.5 7C7 7 3.5 12.5 3.5 17c0 2 1.5 3 3.5 2.5l2-.7c1-.4 1.5-1.3 1.5-2.3V8c0-.6-.4-1-1-1Zm5 0c2.5 0 6 5.5 6 10 0 2-1.5 3-3.5 2.5l-2-.7c-1-.4-1.5-1.3-1.5-2.3V8c0-.6.4-1 1-1Z"/>',
 next:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>'
};

export function icon(name){
 const shape=Object.hasOwn(shapes,name)?shapes[name]:'';
 return shape?`<svg class="ui-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${shape}</svg>`:'';
}

export function statusIcon(key){
 return icon(({pass:'check',near:'near',low:'alert',info:'info','no-target':'target',small:'users',missing:'missing',na:'missing'})[key]??'info');
}
