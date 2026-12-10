export type Priority = "High" | "Medium" | "Low"
export type Status = "Charging" | "Queued" | "Completed" | "Connected"
export type EV = { id: string; plate: string; model: string; battery: number; soc: number; target: number; maxPower: number; priority: Priority; departure: string; status: Status; allocated: number; energy: number; reason: string }
export type Facility = { name: string; capacity: number; buildingLoad: number; reserve: number; tariff: number; stations: number; evs: EV[] }
const seedEVs = (): EV[] => [
  { id:"ev-01", plate:"KA 03 MN 4821", model:"Tesla Model 3", battery:75, soc:24, target:85, maxPower:11, priority:"High", departure:"11:30", status:"Charging", allocated:0, energy:0, reason:"" },
  { id:"ev-02", plate:"KA 05 AB 7310", model:"Tata Nexon EV", battery:40, soc:38, target:90, maxPower:7.2, priority:"Medium", departure:"13:00", status:"Charging", allocated:0, energy:0, reason:"" },
  { id:"ev-03", plate:"KA 51 CX 2084", model:"BYD Atto 3", battery:60, soc:16, target:80, maxPower:11, priority:"High", departure:"10:45", status:"Charging", allocated:0, energy:0, reason:"" },
  { id:"ev-04", plate:"KA 03 PQ 9932", model:"MG ZS EV", battery:50, soc:62, target:90, maxPower:7.2, priority:"Low", departure:"17:30", status:"Charging", allocated:0, energy:0, reason:"" },
  { id:"ev-05", plate:"KA 04 UV 5506", model:"Hyundai Kona", battery:64, soc:31, target:80, maxPower:11, priority:"Medium", departure:"12:15", status:"Charging", allocated:0, energy:0, reason:"" },
]
export const seedFacilities = (): Record<string, Facility> => ({
  campus: { name:"IT Campus Parking", capacity:100, buildingLoad:55, reserve:5, tariff:0.18, stations:12, evs:seedEVs() },
  apartment: { name:"Residential Apartment", capacity:72, buildingLoad:31, reserve:6, tariff:0.15, stations:8, evs:[
    { id:"apt-01",plate:"KA 01 AB 4072",model:"Mahindra XUV400",battery:39,soc:21,target:85,maxPower:7.2,priority:"High",departure:"08:30",status:"Charging",allocated:0,energy:0,reason:"" },
    { id:"apt-02",plate:"KA 02 CD 8851",model:"Tata Tiago EV",battery:24,soc:47,target:90,maxPower:3.3,priority:"Medium",departure:"07:00",status:"Charging",allocated:0,energy:0,reason:"" },
    { id:"apt-03",plate:"KA 03 EF 1629",model:"Kia EV6",battery:77,soc:33,target:80,maxPower:11,priority:"Low",departure:"09:15",status:"Queued",allocated:0,energy:0,reason:"" },
  ]},
})
const priorityWeight: Record<Priority,number> = { High:3, Medium:2, Low:1 }
export function allocate(facility: Facility): Facility {
  const budget = Math.max(0, facility.capacity - facility.buildingLoad - facility.reserve)
  const now = new Date()
  const active = facility.evs.filter(e => e.status === "Charging" || e.status === "Queued" || e.status === "Connected")
  const score = (ev: EV) => {
    const [h,m] = ev.departure.split(":").map(Number)
    const deadline = new Date(now); deadline.setHours(h,m,0,0)
    let hours = (deadline.getTime() - now.getTime()) / 3600000
    if (hours < 0) hours += 24
    const energy = Math.max(0, (ev.target - ev.soc) / 100 * ev.battery)
    const urgency = energy / Math.max(hours, 0.25)
    return priorityWeight[ev.priority] * 12 + Math.min(urgency, 20) + (1 / Math.max(hours,0.25)) * 2
  }
  active.sort((a,b) => score(b) - score(a))
  let left = budget
  const updated = facility.evs.map(ev => {
    if (!active.some(a => a.id === ev.id)) return ev
    const needed = Math.max(0, (ev.target - ev.soc) / 100 * ev.battery)
    if (needed <= 0.02) return { ...ev, soc:ev.target, status:"Completed" as Status, allocated:0, energy:0, reason:"Target state of charge reached" }
    const allocated = Math.max(0, Math.min(ev.maxPower, left))
    left -= allocated
    const hours = Math.max(0.25, Math.min(24, (needed / Math.max(allocated,0.1))))
    const urgency = needed / Math.max(hours, 0.25)
    const reason = allocated >= ev.maxPower ? `${ev.priority} priority · full rate available` : allocated > 0 ? `${ev.priority} priority · ${allocated.toFixed(1)} kW within safe capacity` : "Queued · capacity reserved for higher urgency vehicles"
    return { ...ev, status:allocated > 0 ? "Charging" as Status : "Queued" as Status, allocated, energy:needed, reason, completionHours:hours, urgency }
  })
  return { ...facility, evs:updated }
}
export const availablePower = (f: Facility) => Math.max(0, f.capacity - f.buildingLoad - f.reserve)
