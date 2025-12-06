document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('registroForm');
    const codeInput = document.getElementById('code');
    const submitBtn = document.getElementById('submitBtn');
    const btnText = document.getElementById('btnText');
    const btnLoader = document.getElementById('btnLoader');
    const alert = document.getElementById('alert');

    const urlParams = new URLSearchParams(window.location.search);
    const codeFromUrl = urlParams.get('code');
    if (codeFromUrl) {
        codeInput.value = codeFromUrl.toUpperCase();
    }

    codeInput.addEventListener('input', (e) => {
        e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const code = codeInput.value.trim();
        if (!code) {
            showAlert('Por favor, digite um código válido.', 'error');
            return;
        }

        setLoading(true);
        hideAlert();

        try {
            const validateResponse = await fetch('/api/validar-codigo', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ code })
            });

            const validateData = await validateResponse.json();

            if (!validateData.success) {
                showAlert(validateData.error || 'Código inválido', 'error');
                setLoading(false);
                return;
            }

            const registerResponse = await fetch('/api/registrar', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ code })
            });

            const registerData = await registerResponse.json();

            if (registerData.success) {
                window.location.href = `/sucesso?userId=${registerData.userId || ''}`;
            } else {
                showAlert(registerData.error || 'Erro ao finalizar registro', 'error');
                setLoading(false);
            }
        } catch (error) {
            showAlert('Erro ao processar registro. Tente novamente.', 'error');
            setLoading(false);
        }
    });

    function showAlert(message, type = 'error') {
        alert.textContent = message;
        alert.className = `alert ${type}`;
        alert.style.display = 'block';
        alert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function hideAlert() {
        alert.style.display = 'none';
    }

    function setLoading(loading) {
        submitBtn.disabled = loading;
        btnText.style.display = loading ? 'none' : 'inline';
        btnLoader.style.display = loading ? 'inline-block' : 'none';
    }
});

