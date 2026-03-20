# Script to insert tip processing section into Settings.tsx

file_path = r'c:\Users\ngar\Downloads\jm505-laptop-parts-erp\components\Settings.tsx'

# Read the file
with open(file_path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Find the line to insert after (line containing "                    </div>" which is line 540)
insert_index = -1
for i, line in enumerate(lines):
    if line.strip() == '                    </div>' and i > 530 and i < 550:
        # Check if this is the right line by looking at surrounding context
        if i > 0 and lines[i-1].strip() == '                        </div>':
            insert_index = i
            break

if insert_index != -1:
    # Insert the tip processing section
    tip_section = [
        '\n',
        '                        {/* Tip Processing */}\n',
        '                        <div className="md:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 mt-6">\n',
        '                            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">\n',
        '                                <span className="p-1 bg-purple-100 dark:bg-purple-900/30 text-purple-600 rounded">💰</span> Tip Processing\n',
        '                            </h2>\n',
        '                            <div className="space-y-4">\n',
        '                                <p className="text-sm text-slate-600 dark:text-slate-400">\n',
        '                                    Configure tip processing options for the POS system.\n',
        '                                </p>\n',
        '                                \n',
        '                                <div className="p-4 bg-slate-50 dark:bg-slate-700/30 rounded-lg flex items-center justify-between">\n',
        '                                    <div>\n',
        '                                        <h4 className="font-bold text-sm">Enable Tip Processing</h4>\n',
        '                                        <p className="text-xs text-slate-500">Allow adding tips to transactions</p>\n',
        '                                    </div>\n',
        '                                    <label className="relative inline-flex items-center cursor-pointer">\n',
        '                                        <input \n',
        '                                            type="checkbox" \n',
        '                                            className="sr-only peer" \n',
        '                                            checked={appSettings.pos.tipProcessing.enabled} \n',
        '                                            onChange={e => store.updateTipProcessingSettings({ enabled: e.target.checked })} \n',
        '                                        />\n',
        '                                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 dark:peer-focus:ring-indigo-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[\'\'] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>\n',
        '                                    </label>\n',
        '                                </div>\n',
        '                            </div>\n',
        '                        </div>\n'
    ]
    
    # Insert the tip section at the found index + 1
    for i, line_content in enumerate(tip_section):
        lines.insert(insert_index + 1 + i, line_content)
    
    # Write the modified content back to the file
    with open(file_path, 'w', encoding='utf-8') as f:
        f.writelines(lines)
    
    print("Tip processing section added successfully!")
else:
    print("Could not find the correct location to insert the tip processing section.")