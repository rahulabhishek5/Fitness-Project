/**
 * formUtils.js — Shared form validation helpers.
 * Extracted to eliminate duplication between main.js and userInput.js (dup:b690f352).
 */

/**
 * Validates a NodeList of input elements, toggling the 'error' class on each.
 * @param {NodeListOf<HTMLInputElement>} inputs - The inputs to validate.
 * @returns {boolean} True if all inputs have non-empty trimmed values.
 */
export function validateInputs(inputs) {
    let isValid = true;

    inputs.forEach(input => {
        if (!input.value.trim()) {
            isValid = false;
            input.classList.add('error');
        } else {
            input.classList.remove('error');
        }
    });

    return isValid;
}
