export interface TimeGreetingSnapshot {
  greeting: string
  formattedDate: string
}

export function getTimeGreetingSnapshot(now: Date = new Date()): TimeGreetingSnapshot {
  const hour = now.getHours()

  // 12:00 AM (0) – 11:59 AM (11): Good Morning
  // 12:00 PM (12) – 4:59 PM (16): Good Afternoon
  // 5:00 PM (17) – 11:59 PM (23): Good Evening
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
