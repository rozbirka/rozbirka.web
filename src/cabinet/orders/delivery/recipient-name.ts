export interface RecipientName {
  lastName: string
  firstName: string
  middleName: string
}

/** NP stores names in surname / given name / optional patronymic order. */
export function splitRecipientName(value: string): RecipientName {
  const words = value.trim().split(/\s+/).filter(Boolean)
  if (words.length < 2)
    return { lastName: '', firstName: words[0] ?? '', middleName: '' }
  return {
    lastName: words[0] ?? '',
    firstName: words[1] ?? '',
    middleName: words.slice(2).join(' '),
  }
}

export function suggestRecipientName(
  label: string | null,
): Pick<RecipientName, 'lastName' | 'firstName'> | null {
  const value = label?.trim() ?? ''
  const words = value.split(/\s+/)
  // A customer label can also contain a note, a phone number or a nickname.
  if (
    words.length > 3 ||
    !words.every((word) =>
      /^\p{L}[\p{L}\p{M}]*(?:[’'ʼ-]\p{L}[\p{L}\p{M}]*)*$/u.test(word),
    )
  ) {
    return null
  }
  const { lastName, firstName } = splitRecipientName(value)
  return { lastName, firstName }
}

export const recipientFullName = (value: RecipientName): string =>
  [value.lastName, value.firstName, value.middleName]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ')
