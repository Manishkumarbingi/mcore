export interface TimeGreetingSnapshot {
  greeting: string
  formattedDate: string
}

export function getTimeGreetingSnapshot(now: Date = new Date()): TimeGreetingSnapshot {
  const hour = now.getHours()

  let greeting = 'Good Evening'
  if (hour >= 0 && hour < 12) {
    greeting = 'Good Morning'
  } else if (hour >= 12 && hour < 17) {
    greeting = 'Good Afternoon'
  }

  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(now)

  return {
    greeting,
    formattedDate,
  }
}
