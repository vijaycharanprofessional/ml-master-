import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User, Plus, Trash2, Play, Loader2, ChevronRight, Download, Code,
  X, RefreshCw, Undo2, Redo2, Keyboard, Maximize2, Minimize2, Activity,
} from 'lucide-react';
import { loadPoseDetector, detectPose, extractPoseFeatures, drawPose, KNNClassifier } from '../utils/ml';
import { saveProject, downloadFile } from '../utils/storage';
import { exportProjectToZip } from '../utils/zipExport';
import { useUndoRedo } from '../hooks/useUndoRedo';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import ModelLoading from './ModelLoading';
import SavedIndicator from './SavedIndicator';
import TrainingMetrics from './TrainingMetrics';
import Confetti from './Confetti';
import ColorPicker from './ColorPicker';
import Webcam from './Webcam';

interface ClassData { id: string; name: string; samples: number[][]; color?: string; }
type Step = 'gather' | 'train' | 'preview' | 'export';

export default function PoseProject() {
  const { state: classes, setState: setClasses, undo, redo, canUndo, canRedo } = useUndoRedo<ClassData[]>([
    { id: '1', name: 'Standing', samples: [] },
    { id: '2', name: 'Sitting', samples: [] },
  ]);
  const [activeClassId, setActiveClassId] = useState<string>('1');
  const [step, setStep] = useState<Step>('gather');
  const [, setIsModelLoading] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [prediction, setPrediction] = useState<{ label: string; confidences: Record<string, number> } | null>(null);
  const [webcamOn, setWebcamOn] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [savedVisible, setSavedVisible] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [modelLoadingVisible, setModelLoadingVisible] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [poseDetected, setPoseDetected] = useState(false);

  const webcamRef = useRef<any>(null);
  const previewWebcamRef = useRef<any>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const detectorRef = useRef<any>(null);
  const classifierRef = useRef<KNNClassifier | null>(null);
  const recordingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const poseFrameRef = useRef<number | null>(null);
  const previewFrameRef = useRef<number | null>(null);

  useEffect(() => {
    setModelLoadingVisible(true);
    setIsModelLoading(true);
    loadPoseDetector()
      .then((detector) => { detectorRef.current = detector; })
      .catch((err) => console.error('Failed to load pose detector:', err))
      .finally(() => { setIsModelLoading(false); setTimeout(() => setModelLoadingVisible(false), 500); });
    return () => {
      if (poseFrameRef.current) cancelAnimationFrame(poseFrameRef.current);
      if (previewFrameRef.current) cancelAnimationFrame(previewFrameRef.current);
    };
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (totalSamples > 0) { saveProject('pose', classes); setSavedVisible(true); setTimeout(() => setSavedVisible(false), 2000); }
    }, 1500);
    return () => clearTimeout(timeout);
  }, [classes]);

  const totalSamples = classes.reduce((sum, c) => sum + c.samples.length, 0);
  const canTrain = totalSamples >= 2 && classes.length >= 2;

  useKeyboardShortcuts({
    'ctrl+z': () => undo(),
    'ctrl+shift+z': () => redo(),
    'ctrl+y': () => redo(),
    '1': () => { const c = classes[0]; if (c) setActiveClassId(c.id); },
    '2': () => { const c = classes[1]; if (c) setActiveClassId(c.id); },
    '3': () => { const c = classes[2]; if (c) setActiveClassId(c.id); },
    ' ': (e) => { e.preventDefault(); if (webcamOn && step === 'gather') { if (isRecording) stopRecording(); else startRecording(); } },
    't': () => { if (canTrain && step === 'train') trainModel(); },
    '?': () => setShowShortcuts((s) => !s),
    'escape': () => { setShowExportModal(false); setShowShortcuts(false); },
  }, [classes, webcamOn, step, isRecording, canTrain, undo, redo]);

  const startPoseDetection = useCallback(() => {
    const detect = async () => {
      const video = webcamRef.current?.getVideo();
      if (!video || !detectorRef.current || !canvasRef.current) return;
      try {
        const pose = await detectPose(detectorRef.current, video);
        if (pose) {
          setPoseDetected(true);
          drawPose(canvasRef.current, pose, video.videoWidth || 640, video.videoHeight || 480);
        } else {
          setPoseDetected(false);
          const ctx = canvasRef.current.getContext('2d');
          if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
      } catch (e) { /* ignore */ }
      poseFrameRef.current = requestAnimationFrame(detect);
    };
    detect();
  }, []);

  const captureSample = useCallback(async () => {
    const video = webcamRef.current?.getVideo();
    if (!video || !detectorRef.current) return;
    try {
      const pose = await detectPose(detectorRef.current, video);
      if (pose) {
        const features = extractPoseFeatures(pose);
        if (features) setClasses((prev) => prev.map((c) => c.id === activeClassId ? { ...c, samples: [...c.samples, features] } : c));
      }
    } catch (e) { console.error('Capture error:', e); }
  }, [activeClassId, setClasses]);

  const startRecording = () => { setIsRecording(true); captureSample(); recordingIntervalRef.current = setInterval(() => captureSample(), 300); };
  const stopRecording = () => { setIsRecording(false); if (recordingIntervalRef.current) { clearInterval(recordingIntervalRef.current); recordingIntervalRef.current = null; } };

  const addClass = () => { const newId = String(Date.now()); setClasses((prev) => [...prev, { id: newId, name: `Class ${prev.length + 1}`, samples: [] }]); setActiveClassId(newId); };
  const removeClass = (id: string) => { setClasses((prev) => prev.filter((c) => c.id !== id)); if (activeClassId === id && classes.length > 1) setActiveClassId(classes.find((c) => c.id !== id)?.id || ''); };
  const renameClass = (id: string, name: string) => setClasses((prev) => prev.map((c) => c.id === id ? { ...c, name } : c));

  const trainModel = async () => {
    setIsTraining(true);
    const classifier = new KNNClassifier();
    const labels = classes.map((c) => c.name);
    classifier.setLabels(labels);
    for (let i = 0; i < classes.length; i++) classes[i].samples.forEach((s) => classifier.addExample(s, i));
    classifierRef.current = classifier;
    setIsTraining(false);
    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 3000);
    setStep('preview');
  };

  const startPreviewPredictionLoop = useCallback(() => {
    if (previewFrameRef.current) return;
    const loop = async () => {
      const video = previewWebcamRef.current?.getVideo();
      if (video && detectorRef.current && classifierRef.current) {
        try {
          const pose = await detectPose(detectorRef.current, video);
          if (pose) {
            const features = extractPoseFeatures(pose);
            if (features) {
              const result = classifierRef.current.predict(features, 5);
              if (result) setPrediction(result);
            }
          }
        } catch (e) { /* ignore */ }
      }
      previewFrameRef.current = requestAnimationFrame(loop);
    };
    loop();
  }, []);

  const stopPreviewPredictionLoop = () => {
    if (previewFrameRef.current) {
      cancelAnimationFrame(previewFrameRef.current);
      previewFrameRef.current = null;
    }
  };

  useEffect(() => {
    if (step === 'preview' && classifierRef.current) {
      const timeout = setTimeout(() => startPreviewPredictionLoop(), 800);
      return () => { clearTimeout(timeout); stopPreviewPredictionLoop(); };
    } else {
      stopPreviewPredictionLoop();
    }
  }, [step, startPreviewPredictionLoop]);

  const steps: { key: Step; label: string }[] = [
    { key: 'gather', label: 'Gather' }, { key: 'train', label: 'Train' },
    { key: 'preview', label: 'Preview' }, { key: 'export', label: 'Export' },
  ];

  return (
    <div className="min-h-screen bg-tm-light dark:bg-[#1a1a1a]">
      <Confetti active={showConfetti} />
      <AnimatePresence>{modelLoadingVisible && <ModelLoading modelName="MoveNet Pose Detector" />}</AnimatePresence>
      <div className="bg-white dark:bg-[#1e1e1e] border-b border-tm-border dark:border-[#3c4043] sticky top-16 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-1 flex-wrap">
              {steps.map((s, i) => (
                <div key={s.key} className="flex items-center">
                        <button onClick={() => { if ((s.key === 'preview' || s.key === 'export') && !classifierRef.current) return; setStep(s.key); }}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${step === s.key ? 'bg-purple-500 text-white' : s.key === 'preview' || s.key === 'export' ? classifierRef.current ? 'text-tm-gray hover:bg-gray-100 dark:hover:bg-gray-800' : 'text-gray-300 cursor-not-allowed' : 'text-tm-gray hover:bg-gray-100 dark:hover:bg-gray-800'}`}>
                    {s.label}
                  </button>
                  {i < steps.length - 1 && <ChevronRight className="w-4 h-4 text-gray-300 mx-0.5" />}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <SavedIndicator visible={savedVisible} />
              <div className="hidden sm:flex items-center gap-1">
                <button onClick={undo} disabled={!canUndo} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 transition-colors" title="Undo (Ctrl+Z)"><Undo2 className="w-4 h-4 text-tm-gray" /></button>
                <button onClick={redo} disabled={!canRedo} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 transition-colors" title="Redo (Ctrl+Shift+Z)"><Redo2 className="w-4 h-4 text-tm-gray" /></button>
              </div>
              <button onClick={() => setShowShortcuts(true)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors hidden sm:block" title="Keyboard shortcuts (?)"><Keyboard className="w-4 h-4 text-tm-gray" /></button>
              <button onClick={() => setSidebarCollapsed((s) => !s)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors lg:hidden"><Minimize2 className="w-4 h-4 text-tm-gray" /></button>
              <span className="text-sm text-tm-gray hidden sm:inline">{totalSamples} sample{totalSamples !== 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex gap-6">
          <div className={`${sidebarCollapsed ? 'w-0 overflow-hidden' : 'w-72'} flex-shrink-0 transition-all duration-300`}>
            <div className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-sm border border-tm-border dark:border-[#3c4043] overflow-hidden">
              <div className="p-4 border-b border-tm-border dark:border-[#3c4043] flex items-center justify-between">
                <h3 className="font-medium text-tm-dark dark:text-white">Classes</h3>
                <button onClick={() => setSidebarCollapsed(true)} className="lg:hidden p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"><Minimize2 className="w-4 h-4 text-tm-gray" /></button>
              </div>
              <div className="p-2 space-y-1 max-h-[calc(100vh-300px)] overflow-y-auto">
                {classes.map((cls) => (
                  <div key={cls.id} onClick={() => setActiveClassId(cls.id)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${activeClassId === cls.id ? 'bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800' : 'hover:bg-gray-50 dark:hover:bg-gray-800 border border-transparent'}`}>
                    <div className="flex items-center gap-2">
                      <ColorPicker color={cls.color || '#A855F7'} onChange={(_c) => {}} />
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
                      <div className="mt-2 flex items-center gap-2">
                        <Activity className="w-4 h-4 text-purple-500" />
                        <span className="text-xs text-tm-gray">{cls.samples.length} pose sample{cls.samples.length !== 1 ? 's' : ''}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="p-3 border-t border-tm-border dark:border-[#3c4043]">
                <button onClick={addClass} className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-sm text-tm-gray hover:border-purple-500 hover:text-purple-500 transition-colors">
                  <Plus className="w-4 h-4" />Add a class
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            {sidebarCollapsed && (
              <button onClick={() => setSidebarCollapsed(false)} className="mb-4 flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-[#1e1e1e] border border-tm-border dark:border-[#3c4043] rounded-lg text-sm text-tm-gray hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <Maximize2 className="w-4 h-4" /> Show Classes
              </button>
            )}
            <AnimatePresence mode="wait">
              {step === 'gather' && (
                <motion.div key="gather" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                  <div className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-sm border border-tm-border dark:border-[#3c4043] overflow-hidden">
                    <div className="p-4 border-b border-tm-border dark:border-[#3c4043] flex items-center justify-between flex-wrap gap-2">
                      <h3 className="font-medium text-tm-dark dark:text-white">Webcam — {classes.find((c) => c.id === activeClassId)?.name}</h3>
                      <div className="flex items-center gap-2">
                        {!webcamOn ? (
                          <button onClick={() => { setWebcamOn(true); setTimeout(() => startPoseDetection(), 500); }} className="flex items-center gap-2 px-4 py-2 bg-purple-500 text-white rounded-lg text-sm font-medium hover:bg-purple-600 transition-colors">
                            <User className="w-4 h-4" />Turn on webcam
                          </button>
                        ) : (
                          <button onClick={() => { setWebcamOn(false); if (poseFrameRef.current) cancelAnimationFrame(poseFrameRef.current); }} className="flex items-center gap-2 px-4 py-2 border border-tm-border dark:border-[#3c4043] text-tm-gray rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                            <X className="w-4 h-4" />Turn off
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="p-4">
                      <div className="relative rounded-lg overflow-hidden" style={{ height: '360px', background: '#111' }}>
                        <Webcam ref={webcamRef} on={webcamOn} mirrored={true} className="w-full h-full" />
                        <canvas ref={canvasRef} width={640} height={480} className="absolute inset-0 w-full h-full pointer-events-none" style={{ transform: 'scaleX(-1)' }} />
                        {webcamOn && (
                          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 z-20">
                            <button onMouseDown={startRecording} onMouseUp={stopRecording} onMouseLeave={stopRecording} onTouchStart={startRecording} onTouchEnd={stopRecording}
                              className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${isRecording ? 'bg-red-500 scale-90' : 'bg-white/90 hover:bg-white'}`}>
                              <div className={`w-6 h-6 rounded-full ${isRecording ? 'bg-white' : 'bg-red-500'}`} />
                            </button>
                            <span className="text-white text-sm bg-black/50 px-3 py-1 rounded-full">{poseDetected ? (isRecording ? 'Recording...' : 'Hold to record (Space)') : 'No pose detected'}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 'train' && (
                <motion.div key="train" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-sm border border-tm-border dark:border-[#3c4043] p-8">
                  <div className="text-center max-w-lg mx-auto">
                    <div className="w-20 h-20 rounded-full bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center mx-auto mb-6">
                      {isTraining ? <Loader2 className="w-10 h-10 text-purple-500 animate-spin-slow" /> : <Play className="w-10 h-10 text-purple-500" />}
                    </div>
                    <h3 className="text-2xl font-medium text-tm-dark dark:text-white mb-3">{isTraining ? 'Training your model...' : 'Train Your Model'}</h3>
                    <p className="text-tm-gray mb-8">{isTraining ? 'Processing pose samples and learning patterns...' : 'Click the button below to train your model.'}</p>
                    <TrainingMetrics classes={classes} totalSamples={totalSamples} modelName="MoveNet" algorithm="KNN Classifier" />
                    <button onClick={trainModel} disabled={isTraining || !canTrain}
                      className={`inline-flex items-center gap-2 px-8 py-4 rounded-xl text-lg font-medium transition-all ${canTrain && !isTraining ? 'bg-purple-500 text-white hover:bg-purple-600 shadow-lg hover:shadow-xl' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>
                      {isTraining ? <><Loader2 className="w-5 h-5 animate-spin" />Training...</> : <><Play className="w-5 h-5" />Train Model (T)</>}
                    </button>
                    {!canTrain && <p className="mt-4 text-sm text-purple-600">Add at least 2 classes with samples to train</p>}
                  </div>
                </motion.div>
              )}

              {step === 'preview' && (
                <motion.div key="preview" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                  <div className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-sm border border-tm-border dark:border-[#3c4043] overflow-hidden">
                    <div className="p-4 border-b border-tm-border dark:border-[#3c4043] flex items-center justify-between">
                      <h3 className="font-medium text-tm-dark dark:text-white">Preview</h3>
                      <button onClick={() => { if (previewFrameRef.current) cancelAnimationFrame(previewFrameRef.current); classifierRef.current = null; setPrediction(null); setStep('train'); }}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm text-tm-gray hover:text-tm-dark border border-tm-border dark:border-[#3c4043] rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                        <RefreshCw className="w-3.5 h-3.5" />Retrain
                      </button>
                    </div>
                    <div className="p-4">
                      <div className="relative rounded-lg overflow-hidden" style={{ height: '360px', background: '#111' }}>
                        <Webcam ref={previewWebcamRef} on={true} mirrored={true} className="w-full h-full" />
                        <canvas ref={previewCanvasRef} width={640} height={480} className="absolute inset-0 w-full h-full pointer-events-none" style={{ transform: 'scaleX(-1)' }} />
                        {prediction && (
                          <div className="absolute top-4 left-4 right-4 z-20">
                            <div className="bg-black/70 backdrop-blur-sm rounded-lg p-4">
                              <div className="text-white font-semibold text-lg mb-2">{prediction.label}</div>
                              <div className="space-y-2">
                                {Object.entries(prediction.confidences).sort(([, a], [, b]) => b - a).map(([label, conf]) => (
                                  <div key={label}>
                                    <div className="flex justify-between text-xs text-white/80 mb-1"><span>{label}</span><span>{(conf * 100).toFixed(1)}%</span></div>
                                    <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                                      <motion.div initial={{ width: 0 }} animate={{ width: `${conf * 100}%` }} className="h-full bg-purple-500 rounded-full" />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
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
                    <div className="w-16 h-16 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center mx-auto mb-4"><Download className="w-8 h-8 text-tm-green" /></div>
                    <h3 className="text-2xl font-medium text-tm-dark dark:text-white mb-2">Export Your Model</h3>
                    <p className="text-tm-gray">Use your model in your own projects</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <button onClick={() => { const data = { version: '1.0', type: 'pose', labels: classes.map((c) => c.name), classes: classes.map((c) => ({ name: c.name, sampleCount: c.samples.length })), detector: 'MoveNet Lightning', algorithm: 'KNN', exportedAt: new Date().toISOString() }; downloadFile(JSON.stringify(data, null, 2), 'pose-model.json'); }}
                      className="p-6 border border-tm-border dark:border-[#3c4043] rounded-xl hover:border-purple-500 hover:shadow-md transition-all text-left">
                      <Download className="w-8 h-8 text-purple-500 mb-3" />
                      <h4 className="font-medium text-tm-dark dark:text-white mb-1">Download JSON</h4>
                      <p className="text-sm text-tm-gray">Model metadata & labels</p>
                    </button>
                    <button onClick={() => setShowExportModal(true)} className="p-6 border border-tm-border dark:border-[#3c4043] rounded-xl hover:border-purple-500 hover:shadow-md transition-all text-left">
                      <Code className="w-8 h-8 text-purple-500 mb-3" />
                      <h4 className="font-medium text-tm-dark dark:text-white mb-1">TensorFlow.js</h4>
                      <p className="text-sm text-tm-gray">Use in websites and web apps</p>
                    </button>
                    <button onClick={() => exportProjectToZip({ version: '1.0', type: 'pose', name: 'Pose Project', createdAt: new Date().toISOString(), classes })} className="p-6 border border-tm-border dark:border-[#3c4043] rounded-xl hover:border-purple-500 hover:shadow-md transition-all text-left">
                      <Download className="w-8 h-8 text-pink-500 mb-3" />
                      <h4 className="font-medium text-tm-dark dark:text-white mb-1">Export ZIP</h4>
                      <p className="text-sm text-tm-gray">Full project data</p>
                    </button>
                    <button className="p-6 border border-tm-border dark:border-[#3c4043] rounded-xl hover:border-purple-500 hover:shadow-md transition-all text-left opacity-60 cursor-not-allowed">
                      <Activity className="w-8 h-8 text-pink-500 mb-3" />
                      <h4 className="font-medium text-tm-dark dark:text-white mb-1">TensorFlow Lite</h4>
                      <p className="text-sm text-tm-gray">Use on mobile and edge devices</p>
                    </button>
                  </div>
                  <div className="mt-8 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <h4 className="font-medium text-tm-dark dark:text-white mb-2">Model Info</h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div><span className="text-tm-gray">Classes:</span> <span className="text-tm-dark dark:text-white font-medium">{classes.length}</span></div>
                      <div><span className="text-tm-gray">Samples:</span> <span className="text-tm-dark dark:text-white font-medium">{totalSamples}</span></div>
                      <div><span className="text-tm-gray">Detector:</span> <span className="text-tm-dark dark:text-white font-medium">MoveNet Lightning</span></div>
                      <div><span className="text-tm-gray">Classifier:</span> <span className="text-tm-dark dark:text-white font-medium">KNN</span></div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showShortcuts && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowShortcuts(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-xl max-w-md w-full overflow-hidden">
              <div className="p-4 border-b border-tm-border dark:border-[#3c4043] flex items-center justify-between"><h3 className="font-medium text-tm-dark dark:text-white">Keyboard Shortcuts</h3><button onClick={() => setShowShortcuts(false)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"><X className="w-5 h-5 text-tm-gray" /></button></div>
              <div className="p-4 space-y-3">
                {[{ keys: '1-4', desc: 'Switch to class 1-4' }, { keys: 'Space', desc: 'Hold to record samples' }, { keys: 'T', desc: 'Train model' }, { keys: 'Ctrl+Z', desc: 'Undo' }, { keys: 'Ctrl+Shift+Z', desc: 'Redo' }, { keys: '?', desc: 'Show this help' }, { keys: 'Esc', desc: 'Close modals' }].map((s) => (
                  <div key={s.keys} className="flex items-center justify-between"><span className="text-sm text-tm-gray">{s.desc}</span><kbd className="px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded text-xs font-mono text-tm-dark dark:text-white">{s.keys}</kbd></div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showExportModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowExportModal(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="bg-white dark:bg-[#1e1e1e] rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
              <div className="p-4 border-b border-tm-border dark:border-[#3c4043] flex items-center justify-between"><h3 className="font-medium text-tm-dark dark:text-white">TensorFlow.js Code</h3><button onClick={() => setShowExportModal(false)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"><X className="w-5 h-5 text-tm-gray" /></button></div>
              <div className="p-4 overflow-auto max-h-[60vh]">
                <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-sm overflow-x-auto"><code>{`// Load the pose model
const URL = 'https://teachablemachine.withgoogle.com/models/YOUR_MODEL/';
const model = await tmPose.load(URL + 'model.json', URL + 'metadata.json');

// Make a prediction
const { pose, posenetOutput } = await model.estimatePose(webcam.canvas);
const prediction = await model.predict(posenetOutput);
console.log(prediction);`}</code></pre>
                <div className="mt-4 p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg"><p className="text-sm text-purple-800 dark:text-purple-300"><strong>Note:</strong> Export your model to use it in your own projects with TensorFlow.js.</p></div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
