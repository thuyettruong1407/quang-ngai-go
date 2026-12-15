import assert from 'node:assert/strict'
import { parseTrips, unavailable } from '../server/port-board.ts'
import { mergeVerified, serveFerry } from '../server/ferry-handler.ts'

const direction='saky-lyson', day='2026-12-14', date='14/12/2026'
const card=`<div class="trip-card"><div class="trip-time"><span class="time-info">08:00</span><span class="time-info">08:45</span></div><div class="route-time"><strong>45 phút<div>${date}</div></strong></div><div class="route-two"><div class="route-one">Sa Kỳ</div><div class="route-one">Lý Sơn</div></div><div class="trip-info-logo">Super Biển Đông<div class="price">180.000đ</div></div></div>`
const trips=parseTrips(card,date,direction)
assert.equal(trips[0].ticketPrice,'180.000đ');assert.equal(trips[0].vesselName,'Super Biển Đông')
assert.equal(trips[0].status,'Chưa công bố')
assert.throws(()=>parseTrips(card,date,'lyson-saky'))
assert.throws(()=>parseTrips(card,'15/12/2026',direction))
assert.deepEqual(parseTrips('<p>Hiện chưa có chuyến tàu đăng ký khai thác trong ngày bạn chọn.</p>',date,direction),[])
assert.throws(()=>parseTrips('<p>Lỗi kết nối</p>',date,direction))
const previous={day,routes:[{direction,state:'verified',trips,checkedAt:'2026-12-14T00:00:00Z'}]}
const failed={day,routes:[unavailable(direction),unavailable('lyson-saky')]}
const merged=mergeVerified(failed,previous)
assert.equal(merged.routes[0].state,'cached');assert.deepEqual(merged.routes[0].trips,trips)
assert.equal(merged.routes[1].state,'unavailable');assert.equal(mergeVerified(failed,{...previous,day:'2026-12-13'}).routes[0].state,'unavailable')
for(const [method,url,status] of [['GET','/?refresh=1',401],['POST','/',405]]) {
  const res={setHeader(){},end(){}};await serveFerry({method,url,headers:{}},res,{secret:'test'});assert.equal(res.statusCode,status)
}
console.log('PASS: published times, date and direction checks, empty vs failure, cache isolation and cron auth')