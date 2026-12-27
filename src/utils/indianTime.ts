export interface TimeGreetingSnapshot {
  greeting: string
  formattedDate: string
}

export function getTimeGreetingSnapshot(now: Date = new Date()): TimeGreetingSnapshot {
  const istParts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(now)

  const hourPart = istParts.find((p) => p.type === 'hour')?.value ?? '12'
  const hour = Number.parseInt(hourPart, 10) % 24

  let greeting = 'Good Afternoon'
  if (hour >= 5 && hour < 12) {
    greeting = 'Good Morning'
  } else if (hour >= 17 || hour < 5) {
    greeting = 'Good Evening'
  }

  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(now)

  return {
    greeting,
    formattedDate,
  }
}
