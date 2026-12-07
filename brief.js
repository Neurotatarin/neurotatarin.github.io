(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  let activeBrief = '';
  const campaignParams = new URLSearchParams(window.location.search);
  const campaignTags = ['utm_source', 'utm_campaign', 'utm_content']
    .map(key => [key, campaignParams.get(key)])
    .filter(([, value]) => value && value.length <= 64 && !/[^a-zA-Z0-9_.-]/.test(value))
    .map(([key, value]) => `${key}=${value}`);
  const briefPresets = {
    realty: {type:'Автоматизацию процесса', source:'Документы и таблицы', task:'Хочу упорядочить работу агентства недвижимости: собирать сведения и документы по сделке, видеть пробелы и следующие действия. Мой текущий процесс: '},
    automation: {type:'Автоматизацию процесса', source:'Несколько систем', task:'Хочу убрать ручной перенос данных и связать рабочие сервисы. Сейчас мы делаем так: '},
    product: {type:'Пока не определился', source:'Процесс ещё не настроен', task:'Хочу разработать сайт, приложение или ИИ-помощника. Кто будет пользоваться и какую задачу решать: '},
    documentation: {type:'Инструкцию, API-документацию или регламент', source:'Документы и таблицы', task:'Нужен конкретный технический материал. Что уже есть, для кого он предназначен и по какому критерию принимаем первый результат: '},
    education: {type:'Обучение и внедрение ИИ', source:'Документы и таблицы', task:'Нужен учебный модуль по проверке ИИ-автоматизации. Аудитория, формат и результат обучения: '}
  };
  let lastPresetTask = '';
  document.querySelectorAll('[data-brief-preset]').forEach(link => link.addEventListener('click', () => {
    const preset = briefPresets[link.dataset.briefPreset];
    if (!preset) return;
    const input = $('brief-task');
    if (!input.value.trim() || input.value === lastPresetTask) {
      $('brief-type').value = preset.type;
      $('brief-source').value = preset.source;
      input.value = preset.task;
      lastPresetTask = preset.task;
      input.setCustomValidity('');
      activeBrief = '';
      $('brief-result').hidden = true;
    }
    input.focus({preventScroll:true});
    input.setSelectionRange(input.value.length, input.value.length);
  }));
  $('brief-form').addEventListener('submit', event => {
    event.preventDefault();
    const task = $('brief-task').value.trim();
    if (task.length < 15) {$('brief-task').setCustomValidity('Опишите задачу чуть подробнее: не менее 15 символов.');$('brief-task').reportValidity();return;}
    $('brief-task').setCustomValidity('');
    activeBrief = `Бриф для Ленара\n\nЧто нужно: ${$('brief-type').value}.\nГде идёт работа: ${$('brief-source').value}.\n\nЗадача и ожидаемый результат:\n${task}\n\nКонтроль действий: ${$('brief-review').checked?'нужно подтверждение человека':'границы автономности обсудим отдельно'}.\n\nНа первом обсуждении уточним примеры данных, интеграции, ограничения, сроки и бюджет.`;
    if (campaignTags.length) activeBrief += `\n\nМетки источника: ${campaignTags.join(', ')}.`;
    $('brief-preview').textContent = activeBrief;
    $('brief-result').hidden = false;
    $('copy-status').textContent = '';
    $('brief-result-title').focus();
  });
  $('brief-task').addEventListener('input', () => $('brief-task').setCustomValidity(''));
  ['brief-type','brief-source','brief-task','brief-review'].forEach(id => $(id).addEventListener('input', () => {activeBrief='';$('brief-result').hidden=true;}));
  async function copyBriefText() {
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
      throw new Error('Clipboard API unavailable');
    }
    return navigator.clipboard.writeText(activeBrief);
  }
  $('copy-brief').addEventListener('click', async () => {
    try {await copyBriefText();$('copy-status').textContent='Скопировано. Вставьте бриф в сообщение Ленару.';}
    catch {$('copy-status').textContent='Браузер не разрешил копирование. Выделите текст брифа вручную или скачайте файл.';}
  });
  const openBrief = document.querySelector('.brief-result-actions a[href="https://t.me/lenar_ai"]');
  if (openBrief) {
    openBrief.textContent = 'Скопировать и открыть Telegram ↗';
    openBrief.addEventListener('click', event => {
      if (!activeBrief) return;
      event.preventDefault();
      const telegramWindow = window.open(openBrief.href, '_blank');
      if (telegramWindow) telegramWindow.opener = null;
      copyBriefText()
        .then(() => {$('copy-status').textContent='Бриф скопирован. Вставьте его в открывшийся чат.';})
        .catch(() => {$('copy-status').textContent='Telegram открыт. Браузер не разрешил копирование — выделите текст брифа вручную.';})
        .finally(() => {if (!telegramWindow) window.location.href=openBrief.href;});
    });
  }
  $('download-brief').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([activeBrief],{type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a');link.href=url;link.download='brief-dlya-lenara.txt';link.click();setTimeout(() => URL.revokeObjectURL(url),1000);
  });
})();
