import { useEffect, useState } from 'react'
import { useRows } from '../../lib/cloud'
import { activePlan } from '../../lib/plan'
import { payment, money, vietnam, type Plan } from '../../lib/payments'

type Row = {id:string;uid:string;code?:string;orderId?:string;planId:string;amount:number;status:string;reason?:string;note?:string;createdAt:number}
const day = (s:string) => Date.parse(s+'T00:00:00+07:00')
export function PaymentsAdmin() {
  const {rows:users,error} = useRows('users')
  const [plans,setPlans] = useState<Plan[]>([])
  const [rows,setRows] = useState<Row[]>([])
  const [query,search] = useState(''), [plan,filter] = useState('')
  const [from,start] = useState(''), [to,end] = useState('')
  const [detail,show] = useState(''), [message,say] = useState('')
  const [revision,reload] = useState(0), [busy,wait] = useState(false)
  const [now,clock] = useState(Date.now)
  useEffect(()=>{
    const timer = setInterval(()=>clock(Date.now()),10000)
    return ()=>clearInterval(timer)
  },[])
  useEffect(()=>{
    let stale = false
    const range = `&from=${from?day(from):0}&to=${to?day(to)+86400000:253402300799999}`
    Promise.all([payment<Plan[]>('plans'),payment<Row[]>('report'+range)])
      .then(([options,list])=>{if (!stale) {setPlans(options);setRows(list);say(list.length?'':'Chưa có giao dịch.')}})
      .catch(()=>{if (!stale) {setRows([]);say('Không tải được báo cáo. Kiểm tra khoảng ngày và thử lại.')}})
    return ()=>{stale=true}
  },[from,to,revision])
  async function adjust(target:string,action:string) {
    const note = prompt(`Xác nhận ${action} cho ${target}. Nhập lý do hoặc cách xử lý (ít nhất 5 ký tự):`)
    if (!note) return
    wait(true)
    try { await payment('adjust',{target,action,note,requestId:crypto.randomUUID()}); reload(n=>n+1) }
    catch {say('Không xác nhận được thay đổi. Kiểm tra lại trước khi thực hiện tiếp.')}
    finally {wait(false)}
  }
  const names = new Map(users.map(u=>[u.id,u.email]))
  const match = (text:string)=>text.toLowerCase().includes(query.trim().toLowerCase())
  const list = rows.filter(r=>(!plan || plan===r.planId) && match(`${r.id} ${r.orderId??''} ${r.uid??''} ${names.get(r.uid)??''}`))
  const orders = list.filter(r=>r.code), paid = orders.filter(r=>r.status==='PAID'), pending = orders.filter(r=>r.status==='PENDING')
  return <section className="cloud-form" style={{overflowWrap:'anywhere'}}>
    <label>Tìm mã đơn, email hoặc UID<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
    <label>Gói<select value={plan} onChange={e=>filter(e.target.value)}><option value="">Tất cả</option>{plans.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label>Từ ngày tạo<input type="date" value={from} onChange={e=>start(e.target.value)}/></label>
    <label>Đến hết ngày<input type="date" value={to} onChange={e=>end(e.target.value)}/></label>
    <button onClick={()=>reload(n=>n+1)}>Cập nhật báo cáo</button><p role="status">{error || message}</p>
    <h3>Doanh thu {money(paid.reduce((n,r)=>n+r.amount,0))}</h3>
    <p>Thành công: {paid.length} · Chờ: {pending.length} · Hủy, lỗi hoặc hết hạn: {orders.length-paid.length-pending.length}</p>
    <h3>Đơn hàng và giao dịch</h3>
    {list.map(r=><details key={r.id}><summary>{r.id} · {money(r.amount)} · {r.status} {r.reason}</summary>
      <p>{vietnam(r.createdAt)} · {r.orderId} · {names.get(r.uid)} · {r.planId} {r.note}</p>
      {!r.code && <button onClick={async()=>{try {show(JSON.stringify(await payment('detail&id='+r.id),null,2))} catch {say('Không tải được webhook.')}}}>Chi tiết webhook</button>}
      {r.status==='REVIEW' && <button disabled={busy} onClick={()=>adjust(r.id,'resolve')}>Ghi nhận đã xử lý (không cấp gói)</button>}
    </details>)}
    {detail && <><pre style={{whiteSpace:'pre-wrap'}}>{detail}</pre><button onClick={()=>show('')}>Đóng chi tiết</button></>}
    <h3>Thành viên và điều chỉnh có ghi nhật ký</h3>
    {users.filter(u=>match(`${u.id} ${u.email}`) && (!plan || u.plan===plan)).map(u=><details key={u.id}>
      <summary>{u.email} · {activePlan(u,now)?'Premium':'Không hoạt động'} {u.premiumExpireAt && vietnam(u.premiumExpireAt.toMillis())}</summary>
      {u.id} {plans.map(p=><button key={p.id} disabled={busy || u.locked} onClick={()=>adjust(u.id,p.id)}>Cộng {p.days} ngày</button>)}
    </details>)}
  </section>
}