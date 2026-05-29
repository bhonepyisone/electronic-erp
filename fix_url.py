with open('components/AIAssistant.tsx', 'r') as f:
    c = f.read()
# Fix double ${api${apiKey}}
c = c.replace('${api${apiKey}}', '${apiKey}')
# Also fix triple if any
c = c.replace('${api${api${apiKey}}}', '${apiKey}')
with open('components/AIAssistant.tsx', 'w') as f:
    f.write(c)
# Verify
idx = c.find('generateContent?key=')
print('Fixed URL:', repr(c[idx:idx+50]))
