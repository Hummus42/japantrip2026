import { useApp } from '../ctx'
import { challenge, myGame } from '../lib/games'
export const LOCAL = 'winter-escape:local-battle'
export const GYM = 'winter-escape:gym:'
export const forgetLocalBattle = () => { try { localStorage.removeItem(LOCAL); Object.keys(localStorage).filter(k => k.startsWith(GYM)).forEach(k => localStorage.removeItem(k)) } catch { /* storage blocked */ } }
export function ChallengeBar() {
  const { data, me, now, sync } = useApp(), d = sync === 'device' || myGame(data, me) ? undefined : challenge(data, me, now)
  return d ? <a href="#/battle" className="noprint block bg-beni px-4 py-2.5 text-center font-medium text-white underline underline-offset-4">{d.name} challenges you to a Pokémon battle</a> : null
}
