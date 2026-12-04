function generateLocationCode({ building, floor, rack, level, column }) {
  return [building, floor, rack, `L${level}`, column].filter(Boolean).join("-");
}
module.exports = generateLocationCode;
