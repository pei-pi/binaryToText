document.addEventListener('DOMContentLoaded', () => {
    const inputText = document.getElementById('input-text');
    const outputText = document.getElementById('output-text');
    const inputType = document.getElementById('input-type');
    const outputType = document.getElementById('output-type');
    const convertBtn = document.getElementById('convert-btn');
    const swapBtn = document.getElementById('swap-btn');
    const charCountCurrent = document.getElementById('char-count-current');
    const errorPrompt = document.getElementById('error-prompt');
    const copyBtn = document.getElementById('copy-btn');
    const historyList = document.getElementById('history-list');

    const MAX_CHARS = 1024;
    let history = [];

    // Character Count and Limit Tracking
    inputText.addEventListener('input', () => {
        const length = inputText.value.length;
        charCountCurrent.textContent = length;
        
        if (length > MAX_CHARS) {
            showError(`Character limit exceeded. Maximum ${MAX_CHARS} characters allowed.`);
            inputText.value = inputText.value.substring(0, MAX_CHARS);
            charCountCurrent.textContent = MAX_CHARS;
        } else {
            hideError();
        }
    });

    // Swap Inputs
    swapBtn.addEventListener('click', () => {
        const tempType = inputType.value;
        inputType.value = outputType.value;
        outputType.value = tempType;

        const tempText = inputText.value;
        inputText.value = outputText.value;
        outputText.value = tempText;

        // Trigger input event to update char count
        inputText.dispatchEvent(new Event('input'));
    });

    // Copy to Clipboard
    copyBtn.addEventListener('click', () => {
        if (!outputText.value) return;
        
        navigator.clipboard.writeText(outputText.value).then(() => {
            const originalHTML = copyBtn.innerHTML;
            copyBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#00f2fe" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Copied!`;
            copyBtn.style.color = "#00f2fe";
            copyBtn.style.borderColor = "#00f2fe";
            
            setTimeout(() => {
                copyBtn.innerHTML = originalHTML;
                copyBtn.style.color = "";
                copyBtn.style.borderColor = "";
            }, 2000);
        }).catch(() => {
            showError("Failed to copy to clipboard. Your browser might not support this feature.");
        });
    });

    // UI Feedback Methods
    function showError(msg) {
        errorPrompt.textContent = msg;
        errorPrompt.classList.remove('hidden');
    }

    function hideError() {
        errorPrompt.classList.add('hidden');
        errorPrompt.textContent = '';
    }

    // --- Core Conversion Logic ---

    // 1. Text to Binary
    function textToBinary(text) {
        // Handle utf-8 to binary
        return Array.from(text).map(char => {
            // Encode safely for multi-byte characters like emojis or utf-8 accents
            let chars = [];
            for (let i = 0; i < char.length; i++) {
                let codePoints = unescape(encodeURIComponent(char[i]));
                for (let j = 0; j < codePoints.length; j++) {
                    chars.push(codePoints.charCodeAt(j).toString(2).padStart(8, '0'));
                }
            }
            return chars.join(' ');
        }).join(' ');
    }

    // 2. Binary to Text
    function binaryToText(binary) {
        let cleaned = binary.replace(/[^01]/g, '');
        if (cleaned.length % 8 !== 0 && !binary.includes(' ')) {
            cleaned = cleaned.padStart(Math.ceil(cleaned.length / 8) * 8, '0');
        }
        
        const chunks = binary.trim().includes(' ') 
            ? binary.trim().split(/\s+/) 
            : cleaned.match(/.{1,8}/g);
            
        if (!chunks) return "";

        try {
            const charCodes = chunks.map(chunk => {
                const parsed = parseInt(chunk, 2);
                if (isNaN(parsed)) throw new Error("Invalid binary grouping.");
                return parsed;
            });

            // Decode safely
            const textStr = charCodes.map(code => String.fromCharCode(code)).join('');
            return decodeURIComponent(escape(textStr));
        } catch (e) {
            // Fallback if encode/decode throws for non-utf8 standard
            const charCodes = chunks.map(chunk => String.fromCharCode(parseInt(chunk, 2))).join('');
            return charCodes;
        }
    }

    // 3. General Number Base Conversion (Binary, Octal, Decimal, Hexadecimal)
    function convertNumber(input, fromBase, toBase) {
        const parts = input.trim().split(/\s+/);
        return parts.map(part => {
            if (!part) return '';
            
            // Validate first
            const num = parseInt(part, fromBase);
            if (isNaN(num)) throw new Error(`Invalid base-${fromBase} input string part: '${part}'.`);
            
            // Javascript's built-in conversion handles up to 53-bit integers safely (Number.MAX_SAFE_INTEGER).
            // For strings larger than standard safe integers, BigInt comes in handy.
            try {
                // Remove prefixes if any (e.g. 0x)
                let cleanPart = part;
                if (fromBase === 16 && part.toLowerCase().startsWith('0x')) cleanPart = part.slice(2);
                else if (fromBase === 2 && part.toLowerCase().startsWith('0b')) cleanPart = part.slice(2);
                else if (fromBase === 8 && part.toLowerCase().startsWith('0o')) cleanPart = part.slice(2);
                
                const bigIntNum = BigInt("0" + (fromBase === 16 ? "x" : fromBase === 8 ? "o" : fromBase === 2 ? "b" : "") + cleanPart);
                return bigIntNum.toString(toBase).toUpperCase();
            } catch (e) {
                // If BigInt fails because it was somehow invalid
                return parseInt(part, fromBase).toString(toBase).toUpperCase();
            }
        }).join(' ');
    }

    // Validator for the different formats
    function validateFormat(input, type) {
        switch(type) {
            case 'binary':
                if (/[^01\s]/.test(input)) throw new Error("Binary input can only contain '0', '1', and spaces.");
                break;
            case 'decimal':
                if (/[^0-9\s]/.test(input)) throw new Error("Decimal input can only contain numbers 0-9 and spaces.");
                break;
            case 'octal':
                if (/[^0-7\s]/.test(input)) throw new Error("Octal input can only contain numbers 0-7 and spaces.");
                break;
            case 'hex':
                if (/[^0-9A-Fa-f\s]/.test(input)) throw new Error("Hexadecimal input can only contain numbers 0-9, letters A-F, and spaces.");
                break;
            case 'text':
                // texts are generally always valid formatting-wise.
                break;
        }
    }

    // Type to Base Number Mapper
    function getBase(type) {
        switch(type) {
            case 'binary': return 2;
            case 'octal': return 8;
            case 'decimal': return 10;
            case 'hex': return 16;
            default: return null;
        }
    }

    // Main Router Routine
    function processConversion(input, fromType, toType) {
        if (!input.trim()) return '';
        
        validateFormat(input, fromType);

        if (fromType === toType) return input; // same type

        // Converting from TEXT
        if (fromType === 'text') {
            const bin = textToBinary(input);
            if (toType === 'binary') return bin;
            return convertNumber(bin, 2, getBase(toType));
        }

        // Converting to TEXT
        if (toType === 'text') {
            const bin = fromType === 'binary' ? input : convertNumber(input, getBase(fromType), 2);
            return binaryToText(bin);
        }

        // Converting Numeric Bases
        return convertNumber(input, getBase(fromType), getBase(toType));
    }

    // History Logic
    function addHistoryItem(from, to, input, output) {
        history.unshift({from, to, input, output});
        if (history.length > 5) history.pop();
        
        historyList.innerHTML = '';
        history.forEach(item => {
            const li = document.createElement('li');
            
            const route = document.createElement('div');
            route.className = 'history-item-route';
            route.textContent = `${item.from.toUpperCase()} ➔ ${item.to.toUpperCase()}`;
            
            const data = document.createElement('div');
            data.className = 'history-item-data';
            const shortIn = item.input.length > 40 ? item.input.substring(0, 40) + '...' : item.input;
            const shortOut = item.output.length > 40 ? item.output.substring(0, 40) + '...' : item.output;
            data.textContent = `${shortIn} = ${shortOut}`;
            
            li.appendChild(route);
            li.appendChild(data);
            historyList.appendChild(li);
        });
    }

    // Trigger Conversion Event
    convertBtn.addEventListener('click', () => {
        hideError();
        const input = inputText.value;
        const fromTypeValue = inputType.value;
        const toTypeValue = outputType.value;

        if (!input.trim()) {
            showError("Please enter some data to convert.");
            return;
        }

        // Set visual loading state
        convertBtn.disabled = true;
        const originalText = convertBtn.textContent;
        convertBtn.textContent = "Converting...";

        // Wrap in setTimeout to ensure browser renders UI changes before intensive blocking JS calculations
        setTimeout(() => {
            try {
                const result = processConversion(input, fromTypeValue, toTypeValue);
                outputText.value = result;
                addHistoryItem(fromTypeValue, toTypeValue, input, result);
            } catch (err) {
                showError(err.message);
                outputText.value = '';
            } finally {
                // Restore UI state
                convertBtn.disabled = false;
                convertBtn.textContent = originalText;
            }
        }, 300); // Small 300ms delay to give hover/click animation time to run and show feedback
    });
});
