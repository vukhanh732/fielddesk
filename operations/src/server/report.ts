import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { State, blockers, requireRule, removalConfirmed } from '../domain/work'
export async function report(s: State, id: string) {
  const t = s.tickets.find((x) => x.id === id)
  requireRule(t && t.kind !== 'Support')
  const person = s.people.find((x) => x.id === t.person)!
  const on = t.kind === 'Onboarding' ? t : s.tickets.find((x) => x.id === t.linked)
  const off = t.kind === 'Offboarding' ? t : s.tickets.find((x) => x.id === t.linked)
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([595, 842])
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const green = rgb(0.074, 0.357, 0.275),
    ink = rgb(0.125, 0.145, 0.133),
    grey = rgb(0.31, 0.38, 0.35)
  let y = 780
  function line(text: string, size = 11, strong = false, color = ink) {
    const face = strong ? bold : font
    let value = text.replace(/[^ -~·]/g, '?')
    while (face.widthOfTextAtSize(value, size) > 500) value = value.slice(0, -4) + '...'
    page.drawText(value, { x: 46, y, size, font: face, color })
    y -= size + 11
  }
  function section(label: string) {
    y -= 8
    page.drawLine({
      start: { x: 46, y },
      end: { x: 549, y },
      color: rgb(0.82, 0.86, 0.83),
      thickness: 1,
    })
    y -= 24
    line(label, 10, true, green)
  }
  line('DeskFlow     /     Saltbush Studio', 14, true, green)
  page.drawText('SYNTHETIC DEMO', { x: 451, y: 782, size: 10, font: bold, color: green })
  y -= 22
  line('Equipment handover & return', 25, true)
  line(person.name + '   /   ' + t.id + '   /   ' + t.kind + '   /   ' + t.status, 14, false, grey)
  section('REQUEST')
  line(
    'Owner: ' +
      t.owner +
      '     |     Due: ' +
      t.due +
      ' (Sydney)' +
      (t.linked ? '     |     Linked request: ' + t.linked : ''),
  )
  line(
    'Design Studio approval: ' +
      (on?.approvedBy || 'None') +
      '     |     Selected membership: ' +
      (off?.removed
        ? removalConfirmed(off)
          ? 'Removed'
          : 'Unverified'
        : on?.observed || 'Unknown'),
  )
  line(
    'Account setup: ' +
      (on?.account ? 'Recorded' : 'Unknown') +
      '     |     Sign-in block: ' +
      (off?.blocked ? 'Recorded' : 'Unconfirmed'),
  )
  section('CUSTODY')
  const units = s.custody.filter((x) => x.employee === person.id)
  if (!units.length) line('No assignments recorded.')
  for (const c of units) {
    const next = s.custody
      .filter((x) => x.tag === c.tag && c.ended && x.reserved > c.ended)
      .sort((a, b) => a.reserved.localeCompare(b.reserved))[0]
    const inspection = s.events.find(
      (e) =>
        e.tag === c.tag &&
        ['Pass', 'Repair'].includes(e.action) &&
        e.at >= (c.ended || 'z') &&
        (!next || e.at < next.reserved),
    )
    line(c.tag + '     /     ' + s.devices.find((x) => x.tag === c.tag)?.model, 15, true)
    line(
      'Issued: ' +
        (c.issued || 'Pending') +
        '     Returned: ' +
        ((c.issued && c.ended) || 'Pending'),
      10,
    )
    line(
      'Inspection: ' +
        (inspection?.action || 'Pending') +
        '     |     Condition: ' +
        (c.condition || 'Unrecorded'),
    )
    if (c.issued && !c.ended) line('LAPTOP OUTSTANDING', 12, true, rgb(0.56, 0.16, 0.1))
    y -= 10
  }
  section('OUTCOME')
  line(
    'Open tasks: ' +
      (t.status === 'Cancelled' ? 'None' : blockers(off || t, s.custody).join(', ') || 'None'),
    12,
    true,
  )
  if (t.resolution) line(t.resolution)
  if (
    units.some(
      (c) => c.issued && c.ended && s.devices.find((d) => d.tag === c.tag)?.state === 'Inspection',
    )
  )
    line('Keep returned equipment out of circulation until inspection passes.', 11, false, grey)
  y = 110
  section('EXPORT DETAILS')
  line('Exported ' + new Date().toISOString() + '    /    All timestamps UTC', 10, false, grey)
  line(
    'Fictional equipment and simulated Microsoft observations. For demonstration only.',
    10,
    false,
    grey,
  )
  return pdf.save()
}
