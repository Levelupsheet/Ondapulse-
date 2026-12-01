// Rates are integer microdollars per million tokens from an approved price sheet.
const million = 1_000_000n;

function nonnegativeInteger(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(name + ' must be a nonnegative safe integer');
  }
  return BigInt(value);
}

export function estimateRequestMicros({
  maxInputTokens, maxOutputTokens, inputMicrosPerMillion, outputMicrosPerMillion,
  maxToolCalls = 0, toolMicrosPerCall = 0
}) {
  const input = nonnegativeInteger(maxInputTokens, 'maxInputTokens');
  const output = nonnegativeInteger(maxOutputTokens, 'maxOutputTokens');
  const inputRate = nonnegativeInteger(inputMicrosPerMillion, 'inputMicrosPerMillion');
  const outputRate = nonnegativeInteger(outputMicrosPerMillion, 'outputMicrosPerMillion');
  const calls = nonnegativeInteger(maxToolCalls, 'maxToolCalls');
  const toolRate = nonnegativeInteger(toolMicrosPerCall, 'toolMicrosPerCall');
  const tokenCost = (input * inputRate + output * outputRate + million - 1n) / million;
  return tokenCost + calls * toolRate;
}
