// Selected CSV parsing and file helpers adapted from JellyKit, MIT, Vishal Arora.
// See public/jellykit-license.txt and the repository README for the pinned source.
import Papa from 'papaparse'

export const limit = 512 * 1024
export type Action = { name: string; reason: string; extension: 'json' | 'txt'; run: () => string }
export type Review = { summary: string; actions: Action[] }
export function formatByteSize(bytes: number) {
  return bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB'
}

function jsonReview(text: string): Review {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw Error('Invalid JSON. Check the quotes, commas and brackets.')
  }
  {
    let depth = 0,
      quoted = false
    for (let i = 0; i < text.length; i++) {
      const c = text[i]
      if (quoted && c === '\\') {
        i++
        continue
      }
      if (c === '"') quoted = !quoted
      else if (!quoted) {
        if (c === '[' || c === '{') depth++
        if (c === ']' || c === '}') depth--
      }
      if (depth > 40) throw Error('JSON nesting exceeds the preview limit.')
    }
  }
  const actions: Action[] = [
    {
      name: 'Format JSON',
      reason: 'Indent the document for review. Large numbers may be rounded.',
      extension: 'json',
      run: () => JSON.stringify(data, null, 2),
    },
  ]
  if (typeof data?.asset_id === 'string' && Array.isArray(data.software)) {
    actions.unshift({
      name: 'Review inventory',
      reason: 'Found an asset tag and software list. Check collection age and installed versions.',
      extension: 'txt',
      run: () => {
        const time =
          typeof data.collected_at === 'string' && /(Z|[+-]\d\d:\d\d)$/.test(data.collected_at)
            ? Date.parse(data.collected_at)
            : NaN
        const age = Date.now() - time
        const freshness = !Number.isFinite(age)
          ? 'Missing or invalid collection time'
          : age < 0
            ? 'Future collection time'
            : age > 86400000
              ? 'Stale · over 24 hours old'
              : 'Within 24 hours'
        const rows = data.software.map((item: unknown) => {
          if (
            !item ||
            typeof item !== 'object' ||
            !('product_id' in item) ||
            typeof item.product_id !== 'string' ||
            !('version' in item) ||
            typeof item.version !== 'string'
          )
            return 'Incomplete software entry'
          return item.product_id + '   ' + item.version
        })
        return [
          'Asset   ' + data.asset_id,
          'Collection   ' + freshness,
          'Software entries   ' + rows.length,
          '',
          ...rows,
          '',
          'Local preview only. This does not verify a fix or change a case.',
        ].join('\n')
      },
    })
  }
  return {
    summary:
      'JSON · ' +
      (Array.isArray(data) ? data.length + ' items' : data === null ? 'null' : typeof data),
    actions,
  }
}

function csvReview(input: string): Review {
  const parsed = Papa.parse<string[]>(input.replace(/^\uFEFF/, ''), {
    delimiter: '',
    header: false,
    skipEmptyLines: 'greedy',
    delimitersToGuess: [',', '\t', '|', ';'],
  })
  if (parsed.errors.length)
    throw Error('Could not read this table. Check its delimiter and quoted fields.')
  const [headers, ...rows] = parsed.data
  if (!headers || headers.length < 2 || !rows.length)
    throw Error('Include a header row and at least one data row with two columns.')
  const names = headers.map((x) => x.trim())
  if (names.length > 100 || rows.length > 10000)
    throw Error('Use up to 100 columns and 10,000 records.')
  if (names.some((x) => !x) || new Set(names).size !== names.length)
    throw Error('Every column needs a unique, non-empty heading.')
  if (names.join('').length * rows.length > 1500000)
    throw Error('Table would produce too much output. Use shorter headings or fewer rows.')
  const mismatch = rows.findIndex((row) => row.length !== names.length)
  if (mismatch >= 0)
    throw Error('Record ' + (mismatch + 1) + ' has a different number of fields from the header.')
  const id = names.findIndex((x) =>
    /^(asset[ _-]?(id|tag)|serial[ _-]?(number)?|device[ _-]?id)$/i.test(x),
  )
  const actions: Action[] = [
    {
      name: 'Convert to JSON',
      reason: 'Keep column names and preserve leading zeros in identifiers.',
      extension: 'json',
      run: () =>
        JSON.stringify(
          rows.map((row) => Object.fromEntries(names.map((n, i) => [n, row[i]]))),
          null,
          2,
        ),
    },
  ]
  if (id >= 0)
    actions.unshift({
      name: 'Check asset IDs',
      reason: 'The ' + names[id] + ' column can reveal missing or repeated device IDs.',
      extension: 'txt',
      run: () => {
        const seen = new Map<string, number>(),
          issues: string[] = []
        rows.forEach((row, i) => {
          const key = row[id].trim().toUpperCase()
          if (!key) issues.push('Record ' + (i + 1) + ': missing ID')
          else if (seen.has(key))
            issues.push('Record ' + (i + 1) + ': ' + key + ' repeats record ' + seen.get(key))
          else seen.set(key, i + 1)
        })
        return [
          seen.size +
            ' unique IDs · ' +
            issues.length +
            (issues.length === 1 ? ' issue' : ' issues'),
          ...issues,
        ].join('\n')
      },
    })
  return { summary: rows.length + ' records · ' + names.length + ' columns', actions }
}

export function review(filename: string, text: string): Review {
  if (!text.trim()) throw Error('This file is empty.')
  if (/[\u0000-\u0008\u000e-\u001f]/.test(text)) throw Error('Binary files are not supported.')
  const ext = filename.toLowerCase().split('.').pop()
  if (ext === 'json') return jsonReview(text)
  if (ext === 'txt' && /^\s*[[{]/.test(text)) {
    try {
      return jsonReview(text)
    } catch {
      // Log files often start with a timestamp in brackets.
    }
  }
  if (ext === 'csv' || ext === 'tsv') return csvReview(text)
  if (ext !== 'log' && ext !== 'txt') throw Error('Choose a JSON, CSV, TSV, TXT or LOG file.')
  const lines = text.split(/\r?\n/)
  return {
    summary: 'Text · ' + lines.length + ' lines',
    actions: [
      {
        name: 'Mask emails and IPv4 addresses',
        reason:
          'Review the result before sharing. Names, passwords and other sensitive data may remain.',
        extension: 'txt',
        run: () =>
          text
            .replace(/[\w.+-]{1,100}@[\w.-]{1,200}\.[a-z]{2,63}/gi, '[email]')
            .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]'),
      },
      {
        name: 'Extract warnings and errors',
        reason: 'Keep lines labelled WARN, ERROR, FATAL or FAILED with their line numbers.',
        extension: 'txt',
        run: () =>
          lines
            .flatMap((l, i) =>
              /\b(?:warn(?:ing)?|error|fatal|failed)\b/i.test(l) ? [i + 1 + '  ' + l] : [],
            )
            .join('\n') || 'No matching lines.',
      },
    ],
  }
}
