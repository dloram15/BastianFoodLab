import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {getFirestore,collection,doc,setDoc,deleteDoc,onSnapshot} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';

(async()=>{
const $=id=>document.getElementById(id);
const fmt=c=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(c/100);
const info={
  venta:['Venta','Dinero que te pagaron los clientes.','Ej. 2 órdenes de alitas'],
  gasto:['Gasto','Lo que se acaba y vuelves a comprar: ingredientes, salsas, refrescos, empaques, gas, publicidad.','Ej. pollo y aceite'],
  inversion:['Inversión','Lo que compras para arrancar o crecer y te dura: freidora, mesas, utensilios.','Ej. freidora']
};
let type='venta',rows=[],col=null,channel='casa',pay='';
const MENU=[['Orden de alitas',139,199],['Orden de boneless',159,229],['Papas a la francesa',79,119],['Dedos de queso',89,129],['Aros de cebolla',89,129],['Salchipapas',99,139],['Refresco 355 ml',35,45],['Salsa o dip extra',20,35]];
const qty=MENU.map(()=>0);
const outs=[];
function order(){
  if(type!=='venta')return;
  const rappi=channel==='rappi';
  const t=MENU.reduce((a,m,i)=>a+m[rappi?2:1]*qty[i],0);
  const net=rappi?Math.round(t*(100-34.8))/100:t;
  $('amount').value=net?net.toFixed(2):'';
  $('rappiNote').textContent=rappi&&t?'El cliente paga $'+t+' en Rappi. Menos 34.8% de comisión, te quedan $'+net.toFixed(2)+'.':'';
}
function labels(){
  const sale=type==='venta',rappi=sale&&channel==='rappi';
  $('saleBox').hidden=!sale;
  $('payBox').hidden=!sale||rappi;
  $('what').required=!sale;
  $('whatLabel').textContent=sale?'Nota (opcional)':'¿Qué fue?';
  $('amountLabel').textContent=rappi?'Lo que Rappi te paga (ya sin su comisión)':'Total en pesos';
}
function clearOrder(){qty.fill(0);$('rappiNote').textContent='';outs.forEach(o=>o.textContent='0');}
MENU.forEach((m,i)=>{
  const row=document.createElement('div'),name=document.createElement('span'),price=document.createElement('small'),out=document.createElement('output');
  row.className='item';name.textContent=m[0];price.textContent='$'+m[1]+' en casa';price.dataset.i=i;name.append(price);out.textContent='0';outs.push(out);
  const btn=(txt,n,label)=>{const b=document.createElement('button');b.type='button';b.textContent=txt;b.setAttribute('aria-label',label+' '+m[0]);
    b.onclick=()=>{qty[i]=Math.max(0,qty[i]+n);out.textContent=qty[i];order();};return b;};
  row.append(name,btn('−',-1,'Quitar'),out,btn('+',1,'Agregar'));$('menu').append(row);
});
const pickPay=v=>{pay=v;document.querySelectorAll('[data-p]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===v));};
document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>pickPay(b.dataset.p));
document.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{
  channel=b.dataset.c;
  document.querySelectorAll('[data-c]').forEach(x=>x.setAttribute('aria-pressed',x===b));
  $('menu').querySelectorAll('small').forEach(x=>{const m=MENU[x.dataset.i];x.textContent=channel==='rappi'?'$'+m[2]+' en Rappi':'$'+m[1]+' en casa';});
  $('rappiNote').textContent='';
  $('amount').value='';order();labels();
});

const pick=t=>{
  type=t;
  document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t));
  $('help').textContent=info[t][1];$('what').placeholder=t==='venta'?'Ej. salsa búfalo':info[t][2];
  $('amount').value='';order();labels();
};
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>pick(b.dataset.t));
pick('venta');

const d=new Date(),pad=n=>String(n).padStart(2,'0');
const today=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
$('date').value=today;
$('day').value=today;
$('day').onchange=()=>render();

function renderDay(){
  const sales=rows.filter(r=>r.type==='venta'&&r.date===$('day').value).sort((a,b)=>a.at-b.at);
  const groups=new Map();
  sales.forEach(r=>{
    const name=r.who||(r.what.startsWith('Rappi')?'Pedido Rappi':'Sin nombre');
    const rappi=r.what.startsWith('Rappi');
    const key=r.who?name.toLowerCase()+rappi:r.id;
    if(!groups.has(key))groups.set(key,{name:name+(rappi&&r.who?' (Rappi)':''),cents:0,items:[],pays:new Set(),tip:0,ids:[]});
    const g=groups.get(key);g.cents+=r.cents;if(r.pay)g.pays.add(r.pay);g.tip+=r.tip||0;g.ids.push(r.id);g.items.push(r.what.replace(/^(Casa|Rappi)( · )?/,''));
  });
  const list=[...groups.values()].map(g=>{
    const li=document.createElement('li'),box=document.createElement('div'),det=document.createElement('div'),amt=document.createElement('b');
    box.textContent=g.name==='Pedido Rappi'?g.name:'Comanda de '+g.name;det.className='label';det.textContent=g.items.filter(Boolean).join(' · ');box.append(det);
    const extra=[[...g.pays].join(' y '),g.tip?'Propina '+fmt(g.tip):''].filter(Boolean).join(' · ');
    if(extra){const x=document.createElement('div');x.className='label';x.textContent=extra;box.append(x);}
    amt.textContent=fmt(g.cents);
    const del=document.createElement('button');del.type='button';del.textContent='Borrar';
    del.onclick=async()=>{
      if(del.textContent==='Borrar'){del.textContent='¿Seguro?';setTimeout(()=>del.textContent='Borrar',3000);return;}
      del.disabled=true;
      try{for(const id of g.ids)await col.doc(id).delete();}catch(e){del.disabled=false;$('msg').textContent='No se pudo borrar. Intenta de nuevo.';del.textContent='Error';}
    };
    li.append(box,amt,del);return li;
  });
  if(!list.length){const li=document.createElement('li');li.className='label';li.textContent='Sin comandas este día.';list.push(li);}
  $('orders').replaceChildren(...list);
  $('dayTotal').textContent=fmt(sales.reduce((a,r)=>a+r.cents,0));
  const total=(f,k)=>sales.filter(f).reduce((a,r)=>a+(r[k]||0),0);
  const lines=['Efectivo','Transferencia'].map(m=>m+': '+fmt(total(r=>r.pay===m,'cents'))+' + propina '+fmt(total(r=>r.pay===m,'tip')));
  lines.push('Rappi: '+fmt(total(r=>r.what.startsWith('Rappi'),'cents')),'Propinas del día (no suman al total): '+fmt(total(()=>true,'tip')));
  $('daySplit').replaceChildren(...lines.map(t=>{const d=document.createElement('div');d.textContent=t;return d;}));
}

function render(){
  renderDay();
  const sel=$('month'),cur=sel.value;
  const months=[...new Set(rows.map(r=>r.date.slice(0,7)))].sort().reverse();
  sel.replaceChildren(new Option('Todo',''),...months.map(m=>{
    const [y,mo]=m.split('-');
    return new Option(new Date(y,mo-1,1).toLocaleDateString('es-MX',{month:'long',year:'numeric'}),m);
  }));
  sel.value=months.includes(cur)?cur:'';
  const view=rows.filter(r=>r.date.startsWith(sel.value));
  const sum=(a,t)=>a.reduce((s,r)=>s+(r.type===t?r.cents:0),0);
  const s=sum(view,'venta'),g=sum(view,'gasto'),p=s-g;
  $('tips').textContent=fmt(view.reduce((t,r)=>t+(r.tip||0),0));
  $('sales').textContent=fmt(s);$('costs').textContent=fmt(g);
  $('profit').textContent=fmt(p);
  $('profit').style.color=p<0?'var(--bad)':'var(--good)';
  const inv=sum(rows,'inversion'),left=inv-(sum(rows,'venta')-sum(rows,'gasto'));
  $('invest').textContent=fmt(inv);
  $('leftLabel').textContent=inv&&left<=0?'Ya recuperaste, y sobran':'Falta recuperar';
  $('left').textContent=fmt(inv&&left<=0?-left:Math.max(left,0));

  const items=[...view].sort((a,b)=>b.date.localeCompare(a.date)||b.at-a.at).map(r=>{
    const li=document.createElement('li'),box=document.createElement('div'),sm=document.createElement('div');
    box.textContent=(r.who?r.who+' · ':'')+r.what;
    sm.className='label';sm.textContent=`${info[r.type][0]} · ${r.date.split('-').reverse().join('/')}`;
    box.append(sm);
    const amt=document.createElement('b');
    amt.textContent=(r.type==='venta'?'+':'−')+fmt(r.cents);
    amt.style.color=r.type==='venta'?'var(--good)':'var(--text)';
    const del=document.createElement('button');
    del.type='button';del.textContent='Borrar';
    del.onclick=async()=>{
      if(del.textContent==='Borrar'){del.textContent='¿Seguro?';setTimeout(()=>del.textContent='Borrar',3000);return;}
      del.disabled=true;
      try{await col.doc(r.id).delete();}catch(e){del.disabled=false;$('msg').textContent='No se pudo borrar. Intenta de nuevo.';}
    };
    li.append(box,amt,del);return li;
  });
  if(!items.length){const li=document.createElement('li');li.className='label';li.textContent='Todavía no hay nada anotado.';items.push(li);}
  $('list').replaceChildren(...items);
}
$('month').onchange=render;
render();

const app=initializeApp(firebaseConfig),auth=getAuth(app),fs=getFirestore(app);
col={doc:id=>({set:v=>setDoc(doc(fs,'movimientos',id),v),delete:()=>deleteDoc(doc(fs,'movimientos',id))})};
<<<<<<< HEAD
let stop=null,slow=null;
if(!$('wait')){const w=document.createElement('p');w.id='wait';w.className='label';$('app').before(w);}
=======
let stop=null;
>>>>>>> 5d6798f (Guardar cambios locales)
$('login').onclick=async()=>{
  try{await signInWithPopup(auth,new GoogleAuthProvider());}
  catch(e){$('loginMsg').textContent='No se pudo entrar. Error: '+(e.code||e.message);}
};
$('logout').onclick=()=>signOut(auth);
onAuthStateChanged(auth,user=>{
  if(stop){stop();stop=null;}
<<<<<<< HEAD
  clearTimeout(slow);$('wait').textContent=user?'Cargando tus datos…':'';
  if(user)slow=setTimeout(()=>$('wait').textContent='Está tardando. Revisa tu internet y que la base de datos de Firestore esté creada.',10000);
=======
>>>>>>> 5d6798f (Guardar cambios locales)
  rows=[];render();$('app').hidden=true;$('save').disabled=true;
  $('loginBox').hidden=!!user;$('logout').hidden=!user;
  if(!user)return;
  $('loginMsg').textContent='';
  stop=onSnapshot(collection(fs,'movimientos'),q=>{
    rows=q.docs.map(x=>({id:x.id,...x.data()})).filter(r=>info[r.type]&&typeof r.date==='string'&&Number.isFinite(r.cents));
<<<<<<< HEAD
    clearTimeout(slow);$('wait').textContent='';
    $('app').hidden=false;$('save').disabled=false;
    if($('msg').textContent==='Cargando…')$('msg').textContent='';
    render();
  },e=>{
    clearTimeout(slow);$('wait').textContent='Error al leer la base: '+e.code;
=======
    $('app').hidden=false;$('save').disabled=false;
    if($('msg').textContent==='Cargando…')$('msg').textContent='';
    render();
  },()=>{
>>>>>>> 5d6798f (Guardar cambios locales)
    $('loginBox').hidden=false;
    $('loginMsg').textContent=user.email+' no tiene permiso. Sal y entra con otro correo.';
  });
});

$('excel').onclick=()=>{
  // Evita que Excel interprete un texto como fórmula
  const cell=v=>{let t=String(v??'');if(typeof v==='string'&&/^[=+\-@]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};
  const head=['Fecha','Tipo','Canal','Cliente','Detalle','Total','Método de pago','Propina',...MENU.map(m=>m[0])];
  const data=[...rows].sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at).map(r=>[r.date,info[r.type][0],r.channel||'',r.who||'',r.what,r.cents/100,r.pay||'',(r.tip||0)/100,...MENU.map(m=>r.items?.[m[0]]||0)]);
  const csv='\ufeff'+[head,...data].map(l=>l.map(cell).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  a.download='cuentas-bastian.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};

$('form').onsubmit=async e=>{
  e.preventDefault();
  const note=$('what').value.trim();
  const who=type==='venta'?$('who').value.trim():'';
  if(type==='venta'&&channel==='casa'&&!who){$('msg').textContent='Escribe quién pidió.';return;}
  const items=MENU.map((m,i)=>qty[i]?qty[i]+'× '+m[0]:'').filter(Boolean).join(', ');
  const what=type==='venta'?[channel==='rappi'?'Rappi':'Casa',items,note].filter(Boolean).join(' · '):note;
  if(type==='venta'&&!items&&!note){$('msg').textContent='Elige al menos un producto.';return;}
  const casa=type==='venta'&&channel==='casa';
  if(casa&&!pay){$('msg').textContent='Elige efectivo o transferencia.';return;}
  const cents=Math.round(Number($('amount').value)*100);
  if(!what||!(cents>0)){$('msg').textContent='Escribe qué fue y un total mayor a cero.';return;}
<<<<<<< HEAD
  const task=col.doc(Date.now().toString(36)+Math.random().toString(36).slice(2,6)).set({type,what,who,channel:type==='venta'?channel:'',items:type==='venta'?Object.fromEntries(MENU.map((m,i)=>[m[0],qty[i]]).filter(x=>x[1])):{},pay:casa?pay:'',tip:casa?Math.max(0,Math.round(Number($('tip').value)*100)||0):0,cents,date:$('date').value,at:Date.now()});
  // El formulario se limpia de inmediato; la confirmación llega aparte
  $('day').value=$('date').value;$('who').value='';$('tip').value='';pickPay('');$('what').value='';$('amount').value='';clearOrder();render();
  $('msg').textContent='Enviando…';
  const late=setTimeout(()=>$('msg').textContent='Aún no llega a la base. No cierres la página y toma captura.',8000);
  task.then(()=>{clearTimeout(late);$('msg').textContent='Guardado en la base ✓';})
      .catch(err=>{clearTimeout(late);$('msg').textContent='No se guardó. Error: '+(err.code||err.message);});
=======
  $('save').disabled=true;
  try{
    await col.doc(Date.now().toString(36)+Math.random().toString(36).slice(2,6)).set({type,what,who,channel:type==='venta'?channel:'',items:type==='venta'?Object.fromEntries(MENU.map((m,i)=>[m[0],qty[i]]).filter(x=>x[1])):{},pay:casa?pay:'',tip:casa?Math.max(0,Math.round(Number($('tip').value)*100)||0):0,cents,date:$('date').value,at:Date.now()});
    $('day').value=$('date').value;$('who').value='';$('tip').value='';pickPay('');$('what').value='';$('amount').value='';clearOrder();render();$('msg').textContent='Guardado ✓';
  }catch(err){$('msg').textContent='No se pudo guardar. Intenta de nuevo.';}
  $('save').disabled=false;
>>>>>>> 5d6798f (Guardar cambios locales)
};
})();