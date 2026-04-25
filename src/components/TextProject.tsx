import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText, Plus, Trash2, Play, Loader2, ChevronRight, Download, Code,
  X, RefreshCw, Database, Upload, Globe, Search, Check, Sparkles,
  Undo2, Redo2, Keyboard, Maximize2, Minimize2,
} from 'lucide-react';
import {
  TextClassifier, fetchHuggingFaceDatasetRows, parseCSV, parseJSON, KNOWN_HF_DATASETS,
} from '../utils/text';
import { saveProject, downloadFile } from '../utils/storage';
import { exportProjectToZip } from '../utils/zipExport';
import { useUndoRedo } from '../hooks/useUndoRedo';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import SavedIndicator from './SavedIndicator';
import TrainingMetrics from './TrainingMetrics';
import Confetti from './Confetti';
import ColorPicker from './ColorPicker';

interface ClassData { id: string; name: string; samples: string[]; color?: string; }
type Step = 'gather' | 'train' | 'preview' | 'export';

export default function TextProject() {
  const { state: classes, setState: setClasses, undo, redo, canUndo, canRedo } = useUndoRedo<ClassData[]>([
    { id: '1', name: 'Positive', samples: [] },
    { id: '2', name: 'Negative', samples: [] },
  ]);
  const [activeClassId, setActiveClassId] = useState<string>('1');
  const [step, setStep] = useState<Step>('gather');
  const [isTraining, setIsTraining] = useState(false);
  const [prediction, setPrediction] = useState<{ label: string; confidences: Record<string, number> } | null>(null);
  const [inputText, setInputText] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showHFModal, setShowHFModal] = useState(false);
  const [hfDatasetName, setHfDatasetName] = useState('emotion');
  const [hfLoading, setHfLoading] = useState(false);
  const [hfError, setHfError] = useState<string | null>(null);
  const [hfData, setHfData] = useState<{ rows: any[]; columns: string[]; total: number } | null>(null);
  const [hfTextColumn, setHfTextColumn] = useState('');
  const [hfLabelColumn, setHfLabelColumn] = useState('');
  const [hfOffset, setHfOffset] = useState(0);
  const [bulkText, setBulkText] = useState('');
  const [bulkFormat, setBulkFormat] = useState<'csv' | 'json' | 'txt'>('txt');
  const [savedVisible, setSavedVisible] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  const classifierRef = useRef<TextClassifier | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalSamples = classes.reduce((sum, c) => sum + c.samples.length, 0);
  const canTrain = totalSamples >= 2 && classes.length >= 2;

  useKeyboardShortcuts({
    'ctrl+z': () => undo(),
    'ctrl+shift+z': () => redo(),
    'ctrl+y': () => redo(),
    '1': () => { const c = classes[0]; if (c) setActiveClassId(c.id); },
    '2': () => { const c = classes[1]; if (c) setActiveClassId(c.id); },
    '3': () => { const c = classes[2]; if (c) setActiveClassId(c.id); },
    't': () => { if (canTrain && step === 'train') trainModel(); },
    '?': () => setShowShortcuts((s) => !s),
    'escape': () => { setShowExportModal(false); setShowShortcuts(false); setShowBulkModal(false); setShowHFModal(false); },
  }, [classes, step, canTrain, undo, redo]);

  // Auto-save
  const prevClassesRef = useRef(classes);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSetClasses = (updater: any) => {
    setClasses(updater);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      const currentTotal = prevClassesRef.current.reduce((sum: number, c: ClassData) => sum + c.samples.length, 0);
      if (currentTotal > 0) {
        saveProject('text', prevClassesRef.current);
        setSavedVisible(true);
        setTimeout(() => setSavedVisible(false), 2000);
      }
    }, 1500);
    prevClassesRef.current = typeof updater === 'function' ? updater(prevClassesRef.current) : updater;
  };

  const addClass = () => { const newId = String(Date.now()); handleSetClasses((prev: ClassData[]) => [...prev, { id: newId, name: `Class ${prev.length + 1}`, samples: [] }]); setActiveClassId(newId); };
  const removeClass = (id: string) => { handleSetClasses((prev: ClassData[]) => prev.filter((c) => c.id !== id)); if (activeClassId === id && classes.length > 1) setActiveClassId(classes.find((c) => c.id !== id)?.id || ''); };
  const renameClass = (id: string, name: string) => handleSetClasses((prev: ClassData[]) => prev.map((c) => c.id === id ? { ...c, name } : c));

  const addSample = () => {
    if (!inputText.trim()) return;
    handleSetClasses((prev: ClassData[]) => prev.map((c) => c.id === activeClassId ? { ...c, samples: [...c.samples, inputText.trim()] } : c));
    setInputText('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => { setBulkText(event.target?.result as string); setShowBulkModal(true); if (file.name.endsWith('.csv')) setBulkFormat('csv'); else if (file.name.endsWith('.json')) setBulkFormat('json'); else setBulkFormat('txt'); };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const processBulkData = () => {
    if (!bulkText.trim()) return;
    try {
      if (bulkFormat === 'csv') {
        const { headers, rows } = parseCSV(bulkText);
        if (rows.length === 0) return;
        const textCol = headers.find((h) => ['text', 'sentence', 'content', 'review', 'message', 'tweet'].includes(h.toLowerCase())) || headers[0];
        const labelCol = headers.find((h) => ['label', 'class', 'category', 'sentiment', 'target'].includes(h.toLowerCase())) || headers[1] || headers[0];
        const newSamples: Record<string, string[]> = {};
        rows.forEach((row) => { const text = row[textCol] || ''; const label = String(row[labelCol] || 'Unknown'); if (!text.trim()) return; if (!newSamples[label]) newSamples[label] = []; newSamples[label].push(text.trim()); });
        handleSetClasses((prev: ClassData[]) => { const existing = [...prev]; Object.entries(newSamples).forEach(([label, texts]) => { const ec = existing.find((c) => c.name.toLowerCase() === label.toLowerCase()); if (ec) ec.samples.push(...texts); else existing.push({ id: String(Date.now() + Math.random()), name: label, samples: texts }); }); return existing; });
      } else if (bulkFormat === 'json') {
        const rows = parseJSON(bulkText);
        if (rows.length === 0) return;
        const keys = Object.keys(rows[0]);
        const textKey = keys.find((k) => ['text', 'sentence', 'content', 'review'].includes(k.toLowerCase())) || keys[0];
        const labelKey = keys.find((k) => ['label', 'class', 'category', 'sentiment'].includes(k.toLowerCase())) || keys[1] || keys[0];
        const newSamples: Record<string, string[]> = {};
        rows.forEach((row) => { const text = String(row[textKey] || ''); const label = String(row[labelKey] || 'Unknown'); if (!text.trim()) return; if (!newSamples[label]) newSamples[label] = []; newSamples[label].push(text.trim()); });
        handleSetClasses((prev: ClassData[]) => { const existing = [...prev]; Object.entries(newSamples).forEach(([label, texts]) => { const ec = existing.find((c) => c.name.toLowerCase() === label.toLowerCase()); if (ec) ec.samples.push(...texts); else existing.push({ id: String(Date.now() + Math.random()), name: label, samples: texts }); }); return existing; });
      } else {
        const lines = bulkText.split('\n').filter((l) => l.trim());
        handleSetClasses((prev: ClassData[]) => prev.map((c) => c.id === activeClassId ? { ...c, samples: [...c.samples, ...lines] } : c));
      }
      setShowBulkModal(false); setBulkText('');
    } catch (err) { console.error('Bulk import error:', err); }
  };

  const fetchHF = async () => {
    setHfLoading(true); setHfError(null);
    try {
      const data = await fetchHuggingFaceDatasetRows(hfDatasetName, 'default', 'train', hfOffset, 50);
      setHfData(data);
      if (data.columns.length > 0) {
        const textCol = data.columns.find((c) => ['text', 'sentence', 'content', 'review', 'tweet'].includes(c.toLowerCase())) || data.columns[0];
        const labelCol = data.columns.find((c) => ['label', 'class', 'category', 'sentiment', 'target', 'label_text'].includes(c.toLowerCase())) || data.columns[1] || data.columns[0];
        setHfTextColumn(textCol); setHfLabelColumn(labelCol);
      }
    } catch (err: any) { setHfError(err.message || 'Failed to fetch dataset'); }
    finally { setHfLoading(false); }
  };

  const importHFData = () => {
    if (!hfData) return;
    const newSamples: Record<string, string[]> = {};
    hfData.rows.forEach((row) => { const text = String(row[hfTextColumn] || ''); const label = String(row[hfLabelColumn] || 'Unknown'); if (!text.trim()) return; if (!newSamples[label]) newSamples[label] = []; newSamples[label].push(text.trim()); });
    handleSetClasses((prev: ClassData[]) => { const existing = [...prev]; Object.entries(newSamples).forEach(([label, texts]) => { const ec = existing.find((c) => c.name.toLowerCase() === label.toLowerCase()); if (ec) ec.samples.push(...texts); else existing.push({ id: String(Date.now() + Math.random()), name: label, samples: texts }); }); return existing; });
    setShowHFModal(false); setHfData(null);
  };

  const trainModel = async () => {
    setIsTraining(true);
    const classifier = new TextClassifier();
    const labels = classes.map((c) => c.name);
    classifier.setLabels(labels);
    const samples: { text: string; label: number }[] = [];
    for (let i = 0; i < classes.length; i++) classes[i].samples.forEach((text) => samples.push({ text, label: i }));
    classifier.fit(samples);
    classifierRef.current = classifier;
    setIsTraining(false);
    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 3000);
    setStep('preview');
  };

  const runPrediction = useCallback(() => {
    if (!classifierRef.current || !previewText.trim()) { setPrediction(null); return; }
    const result = classifierRef.current.predict(previewText.trim());
    if (result) setPrediction(result);
  }, [previewText]);

  const exportModel = () => {
    if (!classifierRef.current) return;
    const data = classifierRef.current.exportModel();
    downloadFile(data, 'text-model.json');
  };

  const steps: { key: Step; label: string }[] = [
    { key: 'gather', label: 'Gather' }, { key: 'train', label: 'Train' },
    { key: 'preview', label: 'Preview' }, { key: 'export', label: 'Export' },
  ];

  return (
    <div className="min-h-screen bg-tm-light dark:bg-[#1a1a1a]">
      <Confetti active={showConfetti} />
      <div className="bg-white dark:bg-[#1e1e1e] border-b border-tm-border dark:border-[#3c4043] sticky top-16 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-1 flex-wrap">
              {steps.map((s, i) => (
                <div key={s.key} className="flex items-center">
                  <button onClick={() => { if ((s.key === 'preview' || s.key === 'export') && !classifierRef.current) return; setStep(s.key); }}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${step === s.key ? 'bg-teal-500 text-white' : s.key === 'preview' || s.key === 'export' ? classifierRef.current ? 'text-tm-gray hover:bg-gray-100' : 'text-gray-300 cursor-not-allowed' : 'text-tm-gray hover:bg-gray-100'}`}>
                    {s.label}
                  </button>
                  {i < steps.length - 1 && <ChevronRight className="w-4 h-4 text-gray-300 mx-0.5" />}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <SavedIndicator visible={savedVisible} />
              <div className="hidden sm:flex items-center gap-1">
                <button onClick={undo} disabled={!canUndo} className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30 transition-colors" title="Undo (Ctrl+Z)"><Undo2 className="w-4 h-4 text-tm-gray" /></button>
                <button onClick={redo} disabled={!canRedo} className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30 transition-colors" title="Redo (Ctrl+Shift+Z)"><Redo2 className="w-4 h-4 text-tm-gray" /></button>
              </div>
              <button onClick={() => setShowShortcuts(true)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors hidden sm:block" title="Keyboard shortcuts (?)"><Keyboard className="w-4 h-4 text-tm-gray" /></button>
              <button onClick={() => setSidebarCollapsed((s) => !s)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors lg:hidden"><Minimize2 className="w-4 h-4 text-tm-gray" /></button>
              <span className="text-sm text-tm-gray hidden sm:inline">{totalSamples} sample{totalSamples !== 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex gap-6">
          <div className={`${sidebarCollapsed ? 'w-0 overflow-hidden' : 'w-72'} flex-shrink-0 transition-all duration-300`}>
            <div className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-sm border border-tm-border dark:border-[#3c4043] overflow-hidden">
              <div className="p-4 border-b border-tm-border flex items-center justify-between">
                <h3 className="font-medium text-tm-dark">Classes</h3>
                <button onClick={() => setSidebarCollapsed(true)} className="lg:hidden p-1 hover:bg-gray-100 rounded"><Minimize2 className="w-4 h-4 text-tm-gray" /></button>
              </div>
              <div className="p-2 space-y-1 max-h-[calc(100vh-300px)] overflow-y-auto">
                {classes.map((cls) => (
                  <div key={cls.id} onClick={() => setActiveClassId(cls.id)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${activeClassId === cls.id ? 'bg-teal-50 border border-teal-200' : 'hover:bg-gray-50 border border-transparent'}`}>
                    <div className="flex items-center gap-2">
                      <ColorPicker color={cls.color || '#14B8A6'} onChange={(_c) => {}} />
                      <input value={cls.name} onChange={(e) => renameClass(cls.id, e.target.value)} onClick={(e) => e.stopPropagation()} className="flex-1 text-sm font-medium bg-transparent border-none outline-none text-tm-dark dark:text-white" />
                      <span className="text-xs text-tm-gray">{cls.samples.length}</span>
                      <button 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          if (classes.length <= 2) {
                            if (confirm('You need at least 2 classes to train. Delete anyway?')) {
                              removeClass(cls.id);
                            }
                          } else {
                            removeClass(cls.id);
                          }
                        }} 
                        className="p-1 hover:bg-red-50 rounded text-gray-400 hover:text-red-500 transition-colors"
                        title="Delete class"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {cls.samples.length > 0 && (
                      <div className="mt-2 space-y-1 max-h-24 overflow-y-auto">
                        {cls.samples.slice(0, 3).map((sample, idx) => (
                          <div key={idx} className="flex items-center gap-1 text-xs text-tm-gray">
                            <FileText className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{sample.slice(0, 40)}{sample.length > 40 ? '...' : ''}</span>
                          </div>
                        ))}
                        {cls.samples.length > 3 && <span className="text-xs text-gray-400">+{cls.samples.length - 3} more</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="p-3 border-t border-tm-border space-y-2">
                <button onClick={addClass} className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-dashed border-gray-300 rounded-lg text-sm text-tm-gray hover:border-teal-500 hover:text-teal-500 transition-colors">
                  <Plus className="w-4 h-4" />Add a class
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            {sidebarCollapsed && (
              <button onClick={() => setSidebarCollapsed(false)} className="mb-4 flex items-center gap-2 px-3 py-1.5 bg-white border border-tm-border rounded-lg text-sm text-tm-gray hover:bg-gray-50 transition-colors">
                <Maximize2 className="w-4 h-4" /> Show Classes
              </button>
            )}
            <AnimatePresence mode="wait">
              {step === 'gather' && (
                <motion.div key="gather" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                  <div className="bg-white rounded-xl shadow-sm border border-tm-border overflow-hidden">
                    <div className="p-4 border-b border-tm-border flex items-center justify-between">
                      <h3 className="font-medium text-tm-dark">Add Text — {classes.find((c) => c.id === activeClassId)?.name}</h3>
                    </div>
                    <div className="p-4">
                      <textarea value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder="Type or paste text here..."
                        className="w-full h-32 p-3 border border-tm-border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm" />
                      <div className="flex items-center justify-between mt-3">
                        <span className="text-xs text-tm-gray">{inputText.length} characters</span>
                        <button onClick={addSample} disabled={!inputText.trim()}
                          className="flex items-center gap-2 px-4 py-2 bg-teal-500 text-white rounded-lg text-sm font-medium hover:bg-teal-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                          <Plus className="w-4 h-4" />Add Sample
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <button onClick={() => setShowBulkModal(true)} className="bg-white rounded-xl shadow-sm border border-tm-border p-6 text-left hover:border-teal-500 hover:shadow-md transition-all">
                      <Upload className="w-8 h-8 text-teal-500 mb-3" />
                      <h4 className="font-medium text-tm-dark mb-1">Bulk Import</h4>
                      <p className="text-sm text-tm-gray">Upload CSV, JSON, or TXT files</p>
                    </button>
                    <button onClick={() => { setShowHFModal(true); setHfDatasetName('emotion'); }} className="bg-white rounded-xl shadow-sm border border-tm-border p-6 text-left hover:border-teal-500 hover:shadow-md transition-all">
                      <Database className="w-8 h-8 text-teal-500 mb-3" />
                      <h4 className="font-medium text-tm-dark mb-1">Hugging Face</h4>
                      <p className="text-sm text-tm-gray">Import from HF datasets</p>
                    </button>
                    <label className="bg-white rounded-xl shadow-sm border border-tm-border p-6 text-left hover:border-teal-500 hover:shadow-md transition-all cursor-pointer">
                      <Upload className="w-8 h-8 text-teal-500 mb-3" />
                      <h4 className="font-medium text-tm-dark mb-1">File Upload</h4>
                      <p className="text-sm text-tm-gray">Drag & drop or click to upload</p>
                      <input ref={fileInputRef} type="file" accept=".csv,.json,.txt" onChange={handleFileUpload} className="hidden" />
                    </label>
                  </div>
                </motion.div>
              )}

              {step === 'train' && (
                <motion.div key="train" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-sm border border-tm-border dark:border-[#3c4043] p-8">
                  <div className="text-center max-w-lg mx-auto">
                    <div className="w-20 h-20 rounded-full bg-teal-50 flex items-center justify-center mx-auto mb-6">
                      {isTraining ? <Loader2 className="w-10 h-10 text-teal-500 animate-spin-slow" /> : <Play className="w-10 h-10 text-teal-500" />}
                    </div>
                    <h3 className="text-2xl font-medium text-tm-dark mb-3">{isTraining ? 'Training your model...' : 'Train Your Model'}</h3>
                    <p className="text-tm-gray mb-8">{isTraining ? 'Building vocabulary and computing TF-IDF vectors...' : 'Click the button below to train your text classifier.'}</p>
                    <TrainingMetrics classes={classes} totalSamples={totalSamples} modelName="TF-IDF" algorithm="KNN Classifier" />
                    <button onClick={trainModel} disabled={isTraining || !canTrain}
                      className={`inline-flex items-center gap-2 px-8 py-4 rounded-xl text-lg font-medium transition-all ${canTrain && !isTraining ? 'bg-teal-500 text-white hover:bg-teal-600 shadow-lg hover:shadow-xl' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>
                      {isTraining ? <><Loader2 className="w-5 h-5 animate-spin" />Training...</> : <><Play className="w-5 h-5" />Train Model (T)</>}
                    </button>
                    {!canTrain && <p className="mt-4 text-sm text-teal-600">Add at least 2 classes with samples to train</p>}
                  </div>
                </motion.div>
              )}

              {step === 'preview' && (
                <motion.div key="preview" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                  <div className="bg-white rounded-xl shadow-sm border border-tm-border overflow-hidden">
                    <div className="p-4 border-b border-tm-border flex items-center justify-between">
                      <h3 className="font-medium text-tm-dark">Preview</h3>
                      <button onClick={() => { classifierRef.current = null; setPrediction(null); setStep('train'); }}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm text-tm-gray hover:text-tm-dark border border-tm-border rounded-lg hover:bg-gray-50 transition-colors">
                        <RefreshCw className="w-3.5 h-3.5" />Retrain
                      </button>
                    </div>
                    <div className="p-4">
                      <textarea value={previewText} onChange={(e) => { setPreviewText(e.target.value); if (e.target.value.trim()) setTimeout(() => runPrediction(), 100); else setPrediction(null); }}
                        placeholder="Type text to classify..."
                        className="w-full h-32 p-3 border border-tm-border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm" />
                      {prediction && (
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 p-4 bg-gray-50 rounded-lg">
                          <div className="flex items-center gap-2 mb-3">
                            <Sparkles className="w-5 h-5 text-teal-500" />
                            <span className="font-semibold text-tm-dark text-lg">{prediction.label}</span>
                          </div>
                          <div className="space-y-2">
                            {Object.entries(prediction.confidences).sort(([, a], [, b]) => b - a).map(([label, conf]) => (
                              <div key={label}>
                                <div className="flex justify-between text-xs text-tm-gray mb-1"><span>{label}</span><span>{(conf * 100).toFixed(1)}%</span></div>
                                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                  <motion.div initial={{ width: 0 }} animate={{ width: `${conf * 100}%` }} className="h-full bg-teal-500 rounded-full" />
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-center">
                    <button onClick={() => setStep('export')} className="inline-flex items-center gap-2 px-6 py-3 bg-tm-green text-white rounded-lg font-medium hover:bg-green-600 transition-colors">
                      <Download className="w-4 h-4" />Export Model
                    </button>
                  </div>
                </motion.div>
              )}

              {step === 'export' && (
                <motion.div key="export" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-sm border border-tm-border dark:border-[#3c4043] p-8">
                  <div className="text-center mb-8">
                    <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4"><Download className="w-8 h-8 text-tm-green" /></div>
                    <h3 className="text-2xl font-medium text-tm-dark mb-2">Export Your Model</h3>
                    <p className="text-tm-gray">Download your trained text classifier</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl mx-auto">
                    <button onClick={exportModel} className="p-6 border border-tm-border dark:border-[#3c4043] rounded-xl hover:border-teal-500 hover:shadow-md transition-all text-left">
                      <Download className="w-8 h-8 text-teal-500 mb-3" />
                      <h4 className="font-medium text-tm-dark dark:text-white mb-1">Download JSON</h4>
                      <p className="text-sm text-tm-gray">Model weights + vocabulary</p>
                    </button>
                    <button onClick={() => setShowExportModal(true)} className="p-6 border border-tm-border dark:border-[#3c4043] rounded-xl hover:border-teal-500 hover:shadow-md transition-all text-left">
                      <Code className="w-8 h-8 text-teal-500 mb-3" />
                      <h4 className="font-medium text-tm-dark dark:text-white mb-1">JavaScript Code</h4>
                      <p className="text-sm text-tm-gray">Use in your web app</p>
                    </button>
                    <button onClick={() => exportProjectToZip({ version: '1.0', type: 'text', name: 'Text Project', createdAt: new Date().toISOString(), classes })} className="p-6 border border-tm-border dark:border-[#3c4043] rounded-xl hover:border-teal-500 hover:shadow-md transition-all text-left">
                      <Download className="w-8 h-8 text-purple-500 mb-3" />
                      <h4 className="font-medium text-tm-dark dark:text-white mb-1">Export ZIP</h4>
                      <p className="text-sm text-tm-gray">Full project + CSV data</p>
                    </button>
                  </div>
                  <div className="mt-8 p-4 bg-gray-50 rounded-lg max-w-lg mx-auto">
                    <h4 className="font-medium text-tm-dark mb-2">Model Info</h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div><span className="text-tm-gray">Classes:</span> <span className="text-tm-dark font-medium">{classes.length}</span></div>
                      <div><span className="text-tm-gray">Samples:</span> <span className="text-tm-dark font-medium">{totalSamples}</span></div>
                      <div><span className="text-tm-gray">Algorithm:</span> <span className="text-tm-dark font-medium">TF-IDF + KNN</span></div>
                      <div><span className="text-tm-gray">Type:</span> <span className="text-tm-dark font-medium">Text Classification</span></div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Shortcuts Modal */}
      <AnimatePresence>
        {showShortcuts && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowShortcuts(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
              <div className="p-4 border-b border-tm-border flex items-center justify-between"><h3 className="font-medium text-tm-dark">Keyboard Shortcuts</h3><button onClick={() => setShowShortcuts(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-tm-gray" /></button></div>
              <div className="p-4 space-y-3">
                {[{ keys: '1-4', desc: 'Switch to class 1-4' }, { keys: 'T', desc: 'Train model' }, { keys: 'Ctrl+Z', desc: 'Undo' }, { keys: 'Ctrl+Shift+Z', desc: 'Redo' }, { keys: '?', desc: 'Show this help' }, { keys: 'Esc', desc: 'Close modals' }].map((s) => (
                  <div key={s.keys} className="flex items-center justify-between"><span className="text-sm text-tm-gray">{s.desc}</span><kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono text-tm-dark">{s.keys}</kbd></div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bulk Import Modal */}
      <AnimatePresence>
        {showBulkModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowBulkModal(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
              <div className="p-4 border-b border-tm-border flex items-center justify-between"><h3 className="font-medium text-tm-dark">Bulk Import</h3><button onClick={() => setShowBulkModal(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-tm-gray" /></button></div>
              <div className="p-4">
                <div className="flex gap-2 mb-4">
                  {(['txt', 'csv', 'json'] as const).map((fmt) => (
                    <button key={fmt} onClick={() => setBulkFormat(fmt)} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${bulkFormat === fmt ? 'bg-teal-500 text-white' : 'bg-gray-100 text-tm-gray hover:bg-gray-200'}`}>{fmt.toUpperCase()}</button>
                  ))}
                </div>
                <textarea value={bulkText} onChange={(e) => setBulkText(e.target.value)}
                  placeholder={bulkFormat === 'csv' ? 'text,label\n"I love this!",positive\n"Terrible experience",negative' : bulkFormat === 'json' ? '[{"text": "Hello", "label": "greeting"}]' : 'Paste one text sample per line...'}
                  className="w-full h-48 p-3 border border-tm-border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-500 text-sm font-mono" />
                <div className="flex justify-end gap-2 mt-4">
                  <button onClick={() => setShowBulkModal(false)} className="px-4 py-2 border border-tm-border rounded-lg text-sm text-tm-gray hover:bg-gray-50">Cancel</button>
                  <button onClick={processBulkData} className="px-4 py-2 bg-teal-500 text-white rounded-lg text-sm font-medium hover:bg-teal-600">Import</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hugging Face Modal */}
      <AnimatePresence>
        {showHFModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowHFModal(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[85vh] overflow-hidden">
              <div className="p-4 border-b border-tm-border flex items-center justify-between">
                <div className="flex items-center gap-2"><Globe className="w-5 h-5 text-teal-500" /><h3 className="font-medium text-tm-dark">Import from Hugging Face</h3></div>
                <button onClick={() => setShowHFModal(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-tm-gray" /></button>
              </div>
              <div className="p-4 overflow-auto max-h-[70vh]">
                {/* Suggested Datasets */}
                {!hfData && (
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-tm-dark mb-2">Popular Datasets</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {KNOWN_HF_DATASETS.map((ds) => (
                        <button
                          key={ds.name}
                          onClick={() => { setHfDatasetName(ds.name); }}
                          className={`text-left p-3 rounded-lg border transition-all ${
                            hfDatasetName === ds.name
                              ? 'border-teal-500 bg-teal-50'
                              : 'border-gray-200 hover:border-teal-300 hover:bg-gray-50'
                          }`}
                        >
                          <div className="font-medium text-sm text-tm-dark">{ds.label}</div>
                          <div className="text-xs text-tm-gray mt-0.5">{ds.description}</div>
                          <div className="text-xs text-teal-600 mt-1">{ds.name}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-2 mb-4">
                  <input value={hfDatasetName} onChange={(e) => setHfDatasetName(e.target.value)} placeholder="Dataset name (e.g., dair-ai/emotion, imdb, ag_news)"
                    className="flex-1 px-3 py-2 border border-tm-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
                  <button onClick={fetchHF} disabled={hfLoading}
                    className="flex items-center gap-2 px-4 py-2 bg-teal-500 text-white rounded-lg text-sm font-medium hover:bg-teal-600 disabled:opacity-50">
                    {hfLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}Fetch
                  </button>
                </div>
                {hfError && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    <p className="font-medium mb-1">Error</p>
                    {hfError}
                  </div>
                )}
                {hfData && (
                  <div className="space-y-4">
                    <div className="flex gap-4">
                      <div className="flex-1">
                        <label className="text-xs text-tm-gray mb-1 block">Text Column</label>
                        <select value={hfTextColumn} onChange={(e) => setHfTextColumn(e.target.value)} className="w-full px-3 py-2 border border-tm-border rounded-lg text-sm">
                          {hfData.columns.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                      <div className="flex-1">
                        <label className="text-xs text-tm-gray mb-1 block">Label Column</label>
                        <select value={hfLabelColumn} onChange={(e) => setHfLabelColumn(e.target.value)} className="w-full px-3 py-2 border border-tm-border rounded-lg text-sm">
                          {hfData.columns.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="text-xs text-tm-gray">Showing {hfData.rows.length} of {hfData.total} rows (offset: {hfOffset})</div>
                    <div className="border border-tm-border rounded-lg overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50"><tr>{hfData.columns.map((c) => <th key={c} className="px-3 py-2 text-left text-xs font-medium text-tm-gray">{c}</th>)}</tr></thead>
                        <tbody>
                          {hfData.rows.slice(0, 10).map((row, i) => (
                            <tr key={i} className="border-t border-tm-border">
                              {hfData.columns.map((c) => <td key={c} className="px-3 py-2 text-xs text-tm-dark truncate max-w-[200px]">{String(row[c] || '').slice(0, 100)}</td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex items-center justify-between">
                      <button onClick={() => { setHfOffset(Math.max(0, hfOffset - 50)); fetchHF(); }} disabled={hfOffset === 0} className="px-3 py-1.5 border border-tm-border rounded-lg text-sm disabled:opacity-50">Previous</button>
                      <button onClick={() => { setHfOffset(hfOffset + 50); fetchHF(); }} className="px-3 py-1.5 border border-tm-border rounded-lg text-sm">Next</button>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button onClick={() => setShowHFModal(false)} className="px-4 py-2 border border-tm-border rounded-lg text-sm text-tm-gray hover:bg-gray-50">Cancel</button>
                      <button onClick={importHFData} className="flex items-center gap-2 px-4 py-2 bg-teal-500 text-white rounded-lg text-sm font-medium hover:bg-teal-600"><Check className="w-4 h-4" />Import {hfData.rows.length} Rows</button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Export Code Modal */}
      <AnimatePresence>
        {showExportModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowExportModal(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
              <div className="p-4 border-b border-tm-border flex items-center justify-between"><h3 className="font-medium text-tm-dark">JavaScript Code</h3><button onClick={() => setShowExportModal(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-tm-gray" /></button></div>
              <div className="p-4 overflow-auto max-h-[60vh]">
                <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-sm overflow-x-auto"><code>{`// Load the text model
const modelJson = await fetch('text-model.json').then(r => r.json());

// Simple prediction function
function predict(text, model) {
  const tokens = text.toLowerCase().split(/\\s+/);
  const vec = model.vocab.map(word => {
    const count = tokens.filter(t => t === word).length;
    return (count / tokens.length) * model.idf[model.vocab.indexOf(word)];
  });
  let bestLabel = model.labels[0];
  let bestSim = -1;
  model.examples.forEach(ex => {
    const sim = cosineSimilarity(vec, ex.vector);
    if (sim > bestSim) { bestSim = sim; bestLabel = model.labels[ex.label]; }
  });
  return bestLabel;
}`}</code></pre>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
