import { useLocale } from '../../lib/locale'
import { directions, type Crossing, type Direction } from './port-types'
import './ferry-ticket.css'
import { Ship } from 'lucide-react'

const portHomepage = 'https://cangsaky.com.vn/'

export function FerryTicket({trip, direction, day, timing}: {trip:Crossing;direction:Direction;day:string;timing?:string}) {
  const { t } = useLocale()

  const [from,to]=directions[direction]
  return <li className="port-ticket" data-time={timing}>
    {timing && <span className="port-badge">{t(timing)}</span>}
    <div className="port-ticket-main">
      <div className="port-stop"><strong>{trip.departureTime}</strong><span>{t(from)}</span></div>
      <div className="port-path"><i/><div>{trip.duration}<small>{day.split('-').reverse().join('/')}</small></div><Ship size={20} aria-hidden="true"/><i/></div>
      <div className="port-stop"><strong>{trip.arrivalTime}</strong><span>{t(to)}</span></div>
      <div className="port-fare">{trip.vesselName}<strong>{trip.ticketPrice}</strong></div>
    </div>
    <div className="port-capacity"><span>{trip.vehicleNote}</span><span>{trip.seatNote}</span></div>
    {trip.status!=='Chưa công bố' && <p>{t(trip.status)}</p>}
    <div className="port-actions">
      <a href={portHomepage} target="_blank" rel="noopener noreferrer">{t("Mua vé gửi xe")}</a>
      <a className="port-buy" href={portHomepage} target="_blank" rel="noopener noreferrer">{t("Mua vé tàu")}</a>
    </div>
  </li>
}