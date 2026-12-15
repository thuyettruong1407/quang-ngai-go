import assert from 'node:assert/strict'
import { samples, routeBoard, valid, vnClock } from '../src/features/ferry/schedule.ts'

const {day,time}=vnClock(Date.parse('2026-12-14T17:01:00Z'))
assert.equal(day,'2026-12-15');assert.equal(time,'00:01')
const rows=samples(day)
assert.equal(rows.length,11);assert.ok(rows.every(valid));assert.equal(new Set(rows.map(f=>f.id)).size,11)
assert.ok(!valid({...rows[0],departureTime:'25:00'}))
rows[1].status='cancelled'; rows[2].status='delayed'
const board=routeBoard(rows,'saky-lyson','08:30')
assert.deepEqual(board.map(b=>b.label),['Đã xuất bến','Tạm hoãn','Trễ giờ','Sắp xuất bến','Chờ khởi hành'])
assert.equal(board[3].remaining,300)
assert.equal(routeBoard(rows,'daolon-daobe','10:00')[0].remaining,null)
assert.equal(routeBoard(rows,'daolon-daobe','16:00')[0].label,'Hết khung hoạt động')
console.log('PASS: Vietnam midnight, sample timetables, next departure, delays, cancellations, island operating window')