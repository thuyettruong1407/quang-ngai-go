import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Waves, Mountain, Copy } from 'lucide-react'
import { useSession } from '../../lib/session'
import { money, payment, vietnam, type Plan } from '../../lib/payments'
import { Account } from '../auth/account'
import './checkout.css'

type Order = Plan & {code:string; bank:string; holder:string; account:string; memo:string; qr:string|null;
  mode:string; expiresAt:number; startedAt:number; premiumUntil:number; status:string}

export function Transfer() {
  const {profile,loading} = useSession()
  const [query,setQuery] = useSearchParams()
  const code = query.get('order')
  return <article className="container go-pay">
    <Link to="/uu-dai">← Kho voucher</Link>
    <h1>Premium Quảng Ngãi GO</h1>
    {loading ? <p>Đang kiểm tra tài khoản…</p> : profile?.locked ? <p>Tài khoản đã khóa.</p> :
      code && profile ? <Receipt key={profile.uid+code} code={code} reset={()=>setQuery({})}/> :
      <Choose key={profile?.uid} signed={!!profile} open={order=>setQuery({order})}/>}
  </article>
}
function Choose({signed,open}:{signed:boolean;open:(code:string)=>void}) {
  const [plans,set] = useState<Plan[]>([])
  const [message,say] = useState('Đang tải giá…')
  const [busy,wait] = useState(false)
  useEffect(()=>{ payment<Plan[]>('plans').then(rows=>{set(rows);say('')}).catch(()=>say('Không tải được giá. Vui lòng tải lại trang.')) },[])
  async function buy(planId:string) {
    wait(true)
    try { open((await payment<Order>('create',{planId})).code) }
    catch (e) { say(e instanceof Error && e.message === '429'?'Bạn tạo đơn quá nhanh. Vui lòng đợi một phút.':'Chưa tạo được đơn. Không chuyển tiền, vui lòng thử lại sau.'); wait(false) }
  }
  return <><p>Chọn thời gian cho chuyến đi. Nếu còn hạn, số ngày mới sẽ được cộng tiếp.</p>
    <div className="go-options">{plans.map((p,i)=><section key={p.id}>
      {i ? <Mountain aria-hidden="true"/> : <Waves aria-hidden="true"/>}
      <h2>{p.name}</h2><strong>{money(p.amount)}</strong><p>{p.days} ngày sử dụng</p>
      {signed ? <button disabled={busy} onClick={()=>buy(p.id)}>Mua ngay</button> : <Account label="Mua ngay"/>}
    </section>)}</div><p role="status">{message}</p></>
}
function Receipt({code,reset}:{code:string;reset:()=>void}) {
  const [order,set] = useState<Order>()
  const [notice,say] = useState('')
  const [copy,copied] = useState('')
  useEffect(()=>{
    let stopped = false, timer:number
    async function poll() {
      try {
        const row = await payment<Order>('status&code='+encodeURIComponent(code))
        if (stopped) return
        set(row); say('')
        if (row.status !== 'PENDING') return
      } catch {
        if (stopped) return
        set(undefined); say('Không xác minh được đơn. Đang thử lại, vui lòng không chuyển thêm tiền.')
      }
      timer = window.setTimeout(poll,5000)
    }
    void poll()
    return ()=>{stopped=true;clearTimeout(timer)}
  },[code])
  if (!order) return <><p role="status">{notice || 'Đang kiểm tra đơn…'}</p>{notice && <button onClick={reset}>Về danh sách gói</button>}</>
  if (order.status === 'PAID') return <section role="status"><h2>Thanh toán thành công</h2><p>{order.name} · {money(order.amount)}</p>
    <p>Bắt đầu kỳ mới: {vietnam(order.startedAt)}<br/>Hết hạn: {vietnam(order.premiumUntil)}</p><Link className="button button-primary" to="/">Quay lại website</Link></section>
  if (order.status !== 'PENDING') return <section><h2>{order.status === 'CANCELLED'?'Đơn đã hủy':'Đơn hàng hết hạn'}</h2><p>Nếu đã chuyển tiền, hãy liên hệ quản trị với mã {code}. Không chuyển lại.</p><button onClick={reset}>Tạo đơn mới</button></section>
  return <section><h2>{order.name}</h2><strong>{money(order.amount)}</strong><p role="status">Đang chờ thanh toán · Hạn {vietnam(order.expiresAt)}</p>
    {order.qr ? <><img width="280" referrerPolicy="no-referrer" src={order.qr} alt="VietQR chuyển khoản" onError={()=>say('Không tải được QR')}/><a href={order.qr+'&download=true'}>Tải QR</a></> : <b>Test mode · Chỉ mô phỏng trên SePay, không chuyển tiền thật.</b>}
    <p>{order.bank} · {order.holder}<br/>Số tài khoản: <b>{order.account}</b></p>
    <p>Mã đơn: {code}<br/>Nội dung: <b>{order.memo}</b></p>
    <button onClick={async()=>{try { await navigator.clipboard.writeText(order.memo); copied('Đã sao chép.') } catch {copied('Hãy chọn và sao chép nội dung bên trên.')} }}><Copy size={18}/> Sao chép nội dung</button>
    <p role="status">{copy || notice}</p></section>
}