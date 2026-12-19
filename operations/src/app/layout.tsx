import '@fontsource-variable/geist'
import './font.css'
import './style.css'
import './field.css'
export const metadata = {
  title: 'Fielddesk | IT operations',
  description: 'Manage laptop custody, staff access and security checks at Saltbush Studio.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body>{children}</body>
    </html>
  )
}
