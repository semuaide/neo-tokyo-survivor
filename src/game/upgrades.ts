export type UpId = "chain" | "orbit" | "spread" | "nova" | "magnet" | "shield";
export interface UpDef { id: UpId; name: string; desc: string; color: string; max: number; icon: string; }
export const UPGRADES: UpDef[] = [
  { id: "chain", name: "Petir Berantai", desc: "Petir listrik melompat antar musuh. Tiap level menambah lompatan & daya.", color: "#7ae8ff", max: 5, icon: "chain" },
  { id: "orbit", name: "Pedang Orbit Neon", desc: "+1 pedang plasma berputar di sekitarmu dan menebas kerumunan.", color: "#ff4fd8", max: 6, icon: "orbit" },
  { id: "spread", name: "Meriam Plasma Kipas", desc: "Tembakkan lebih banyak peluru plasma menyebar seperti kipas.", color: "#22e8ff", max: 5, icon: "spread" },
  { id: "nova", name: "Ledakan Nova", desc: "Gelombang EMP berkala menghantam semua musuh di sekitarmu.", color: "#b48cff", max: 5, icon: "nova" },
  { id: "magnet", name: "Magnet Turbo", desc: "Tarik Kristal XP dari lebih jauh dan lari lebih kencang.", color: "#9dff3a", max: 4, icon: "magnet" },
  { id: "shield", name: "Perisai & Pulih HP", desc: "Pulihkan 40 HP dan dapatkan perisai yang menahan serangan.", color: "#ffc23a", max: 99, icon: "shield" },
];
