# PowerShell script to insert tip processing section into Settings.tsx

$filePath = "c:\Users\ngar\Downloads\jm505-laptop-parts-erp\components\Settings.tsx"

# Read the file content
$content = Get-Content $filePath

# Find the line to insert after (looking for the specific pattern)
$insertIndex = -1
for ($i = 0; $i -lt $content.Length; $i++) {
    if ($content[$i].Trim() -eq "                    </div>" -and $i -gt 530 -and $i -lt 550) {
        # Check if this is the right line by looking at surrounding context
        if ($i -gt 0 -and $content[$i-1].Trim() -eq "                        </div>") {
            $insertIndex = $i
            break
        }
    }
}

if ($insertIndex -ne -1) {
    # Create the tip processing section
    $tipSection = @(
        "",
        "                        {/* Tip Processing */}",
        "                        <div className=`"md:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 mt-6`">",
        "                            <h2 className=`"text-lg font-bold mb-4 flex items-center gap-2`">",
        "                                <span className=`"p-1 bg-purple-100 dark:bg-purple-900/30 text-purple-600 rounded`">💰</span> Tip Processing",
        "                            </h2>",
        "                            <div className=`"space-y-4`">",
        "                                <p className=`"text-sm text-slate-600 dark:text-slate-400`">",
        "                                    Configure tip processing options for the POS system.",
        "                                </p>",
        "                                ",
        "                                <div className=`"p-4 bg-slate-50 dark:bg-slate-700/30 rounded-lg flex items-center justify-between`">",
        "                                    <div>",
        "                                        <h4 className=`"font-bold text-sm`">Enable Tip Processing</h4>",
        "                                        <p className=`"text-xs text-slate-500`">Allow adding tips to transactions</p>",
        "                                    </div>",
        "                                    <label className=`"relative inline-flex items-center cursor-pointer`">",
        "                                        <input ",
        "                                            type=`"checkbox`" ",
        "                                            className=`"sr-only peer`" ",
        "                                            checked={appSettings.pos.tipProcessing.enabled} ",
        "                                            onChange={e => store.updateTipProcessingSettings({ enabled: e.target.checked })} ",
        "                                        />",
        "                                        <div className=`"w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600`"></div>",
        "                                    </label>",
        "                                </div>",
        "                            </div>",
        "                        </div>"
    )
    
    # Insert the tip section at the found index + 1
    $newContent = @()
    for ($i = 0; $i -lt $content.Length; $i++) {
        $newContent += $content[$i]
        if ($i -eq $insertIndex) {
            $newContent += $tipSection
        }
    }
    
    # Write the modified content back to the file
    $newContent | Set-Content $filePath -Encoding UTF8
    
    Write-Host "Tip processing section added successfully!"
} else {
    Write-Host "Could not find the correct location to insert the tip processing section."
}