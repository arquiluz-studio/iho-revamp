export type SocialChoice = { id: string; label: string }

export type CountrySocialPick = {
  code: string
  name: string
  accountId: string | null
  accounts: SocialChoice[]
}

export type LineSocialPick = { id: string; name: string; accountId: string | null }
