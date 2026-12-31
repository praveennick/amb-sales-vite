import { STOCK_FIELDS } from "./inventoryModel";

export default function StockQuantityFields({ value, setValue }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {STOCK_FIELDS.map(([key, label]) => (
        <label key={key} className="block">
          <span className="field-label">{label}</span>
          <input
            className="field"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="0"
            value={value[key] ?? ""}
            onChange={(event) =>
              setValue((previous) => ({
                ...previous,
                [key]: event.target.value,
              }))
            }
          />
        </label>
      ))}
    </div>
  );
}
