'use strict';
loadStoredProject();
loadStoredLibrary();
bindEngineeringFocus();
startEditor();
if(!$('#panel').innerHTML.trim()||!$('#roomInfo').textContent.trim())throw Error('Редактор не сформировал параметры');
window.engineerBoot.ready(projectRestoreError,libraryRestoreError,projectRestoreRaw,libraryRestoreRaw);
