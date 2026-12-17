export default function ActivityFilter({ value = "", onChange }: { value?: string; onChange?: (value: string) => void }) {
  return <label className="flex flex-col gap-1 text-sm font-semibold">Your resources
    <select name="activity" className="rounded-lg border border-[#c5d8c3] bg-white px-3 py-2"
      defaultValue={value} onChange={onChange ? event => onChange(event.target.value) : undefined}>
      <option value="">All resources</option>
      <option value="undownloaded">Not yet downloaded</option>
      <option value="downloaded">Previously downloaded</option>
      <option value="favourites">Favourites</option>
    </select>
  </label>;
}
