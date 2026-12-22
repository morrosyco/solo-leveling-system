// Estimates only (Mifflin-St Jeor). Not medical advice.
export function nutrition(p, bmi) {
  const age = Number(p.age) || 25;
  const male = p.gender === "Male";
  const minor = age < 18;
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * age + (male ? 5 : -161);
  const factor = p.days <= 3 ? 1.375 : p.days === 4 ? 1.5 : p.days === 5 ? 1.6 : 1.7;
  const tdee = bmr * factor;

  let adj = 0;
  let mode = "MAINTENANCE";
  if (p.goal === "Fat Loss" && !minor && bmi >= 18.5) {
    adj = bmi >= 30 ? -0.25 : -0.18;
    mode = "CALORIC DEFICIT";
  } else if (p.goal === "Muscle Gain") {
    adj = bmi >= 30 ? 0 : 0.1;
    mode = adj ? "LEAN SURPLUS" : "MAINTENANCE";
  } else if (p.goal === "Endurance/Stamina") {
    adj = 0.05;
    mode = "FUEL SURPLUS";
  }

  let cal = tdee * (1 + adj);
  if (!minor) cal = Math.max(cal, male ? 1500 : 1200);
  cal = Math.round(cal / 10) * 10;

  const refW = bmi >= 30 ? 25 * (p.height / 100) ** 2 : p.weight;
  const perKg = p.goal === "Fat Loss" ? 2 : p.goal === "Muscle Gain" ? 1.8 : 1.5;
  const protein = Math.round(refW * perKg);
  const fat = Math.round((cal * 0.27) / 9);
  const carbs = Math.max(0, Math.round((cal - protein * 4 - fat * 9) / 4));
  const water = Math.round(refW * 0.035 * 10) / 10;
  return { cal, protein, fat, carbs, water, mode, maintenance: Math.round(tdee / 10) * 10, minor };
}
