import { motion } from 'framer-motion';
import {
  Camera,
  Mic,
  User,
  FileText,
  ArrowRight,
  Sparkles,
  Upload,
  Play,
  Download,
  ChevronRight,
  BookOpen,
  Users,
  Lightbulb,
  ExternalLink,
} from 'lucide-react';

interface HomePageProps {
  onSelectProject: (type: 'image' | 'audio' | 'pose' | 'text') => void;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' as const },
  },
};

export default function HomePage({ onSelectProject }: HomePageProps) {
  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="text-center"
          >
            <motion.div variants={itemVariants} className="mb-6">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 text-tm-blue text-sm font-medium">
                <Sparkles className="w-4 h-4" />
                No coding required
              </span>
            </motion.div>

            <motion.h1
              variants={itemVariants}
              className="text-4xl sm:text-5xl lg:text-6xl font-light text-tm-dark tracking-tight mb-6"
            >
              Train AI to recognize
              <br />
              <span className="font-normal">images, sounds, poses, & text.</span>
            </motion.h1>

            <motion.p
              variants={itemVariants}
              className="text-lg sm:text-xl text-tm-gray max-w-3xl mx-auto mb-10 leading-relaxed"
            >
              A fast, easy way to create machine learning models for your sites, apps, and more
              <span className="text-tm-dark font-medium"> – no expertise or coding required.</span>
            </motion.p>

            <motion.div variants={itemVariants} className="flex flex-wrap justify-center gap-4 mb-16">
              <button
                onClick={() => onSelectProject('image')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-tm-blue text-white rounded-lg font-medium hover:bg-blue-600 transition-colors shadow-sm"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </button>
              <button className="inline-flex items-center gap-2 px-6 py-3 border border-tm-border text-tm-dark rounded-lg font-medium hover:bg-tm-light transition-colors">
                <BookOpen className="w-4 h-4" />
                Learn More
              </button>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Project Cards */}
      <section className="py-12 bg-tm-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            {/* Image Project */}
            <motion.button
              variants={itemVariants}
              onClick={() => onSelectProject('image')}
              className="group relative overflow-hidden rounded-2xl p-8 text-left transition-all duration-300 hover:shadow-xl hover:-translate-y-1 gradient-image"
            >
              <div className="relative z-10">
                <div className="w-14 h-14 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center mb-6">
                  <Camera className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold text-white mb-2">Image Project</h3>
                <p className="text-white/80 text-sm leading-relaxed mb-4">
                  Teach a model to classify images using files or your webcam.
                </p>
                <div className="flex items-center gap-1 text-white font-medium text-sm">
                  Start Project
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            </motion.button>

            {/* Audio Project */}
            <motion.button
              variants={itemVariants}
              onClick={() => onSelectProject('audio')}
              className="group relative overflow-hidden rounded-2xl p-8 text-left transition-all duration-300 hover:shadow-xl hover:-translate-y-1 gradient-audio"
            >
              <div className="relative z-10">
                <div className="w-14 h-14 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center mb-6">
                  <Mic className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold text-white mb-2">Audio Project</h3>
                <p className="text-white/80 text-sm leading-relaxed mb-4">
                  Teach a model to classify audio by recording short samples.
                </p>
                <div className="flex items-center gap-1 text-white font-medium text-sm">
                  Start Project
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            </motion.button>

            {/* Pose Project */}
            <motion.button
              variants={itemVariants}
              onClick={() => onSelectProject('pose')}
              className="group relative overflow-hidden rounded-2xl p-8 text-left transition-all duration-300 hover:shadow-xl hover:-translate-y-1 gradient-pose"
            >
              <div className="relative z-10">
                <div className="w-14 h-14 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center mb-6">
                  <User className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold text-white mb-2">Pose Project</h3>
                <p className="text-white/80 text-sm leading-relaxed mb-4">
                  Teach a model to classify body positions using your webcam.
                </p>
                <div className="flex items-center gap-1 text-white font-medium text-sm">
                  Start Project
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            </motion.button>

            {/* Text Project */}
            <motion.button
              variants={itemVariants}
              onClick={() => onSelectProject('text')}
              className="group relative overflow-hidden rounded-2xl p-8 text-left transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
              style={{ background: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)' }}
            >
              <div className="relative z-10">
                <div className="w-14 h-14 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center mb-6">
                  <FileText className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-2xl font-semibold text-white mb-2">Text Project</h3>
                <p className="text-white/80 text-sm leading-relaxed mb-4">
                  Teach a model to classify text with bulk import from Hugging Face.
                </p>
                <div className="flex items-center gap-1 text-white font-medium text-sm">
                  Start Project
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            </motion.button>
          </motion.div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-light text-tm-dark mb-4">
              How it works
            </h2>
            <p className="text-tm-gray text-lg max-w-2xl mx-auto">
              Create a machine learning model in three simple steps
            </p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-1 md:grid-cols-3 gap-8"
          >
            <motion.div variants={itemVariants} className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center mx-auto mb-5">
                <Upload className="w-8 h-8 text-tm-blue" />
              </div>
              <h3 className="text-xl font-medium text-tm-dark mb-2">1. Gather</h3>
              <p className="text-tm-gray text-sm leading-relaxed">
                Gather and group your examples into classes, or categories, that you want the computer to learn.
              </p>
            </motion.div>

            <motion.div variants={itemVariants} className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-green-50 flex items-center justify-center mx-auto mb-5">
                <Play className="w-8 h-8 text-tm-green" />
              </div>
              <h3 className="text-xl font-medium text-tm-dark mb-2">2. Train</h3>
              <p className="text-tm-gray text-sm leading-relaxed">
                Train your model, then instantly test it out to see whether it can correctly classify new examples.
              </p>
            </motion.div>

            <motion.div variants={itemVariants} className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-amber-50 flex items-center justify-center mx-auto mb-5">
                <Download className="w-8 h-8 text-amber-600" />
              </div>
              <h3 className="text-xl font-medium text-tm-dark mb-2">3. Export</h3>
              <p className="text-tm-gray text-sm leading-relaxed">
                Export your model for your projects: sites, apps, and more. You can download your model or host it online.
              </p>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 bg-tm-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-light text-tm-dark mb-4">
              Why ML Master?
            </h2>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {[
              {
                icon: <Lightbulb className="w-6 h-6 text-tm-blue" />,
                title: 'No coding required',
                desc: 'Use files or capture examples live with your webcam or microphone.',
              },
              {
                icon: <Users className="w-6 h-6 text-tm-green" />,
                title: 'Privacy first',
                desc: 'Your data stays on your device. Nothing is uploaded to the cloud unless you choose to save.',
              },
              {
                icon: <Sparkles className="w-6 h-6 text-amber-500" />,
                title: 'Fast & easy',
                desc: 'Train a model in seconds, not hours. All processing happens in your browser.',
              },
              {
                icon: <Download className="w-6 h-6 text-purple-500" />,
                title: 'Export anywhere',
                desc: 'Use your model in websites, apps, physical machines, and more with TensorFlow.js.',
              },
              {
                icon: <BookOpen className="w-6 h-6 text-tm-red" />,
                title: 'Educational',
                desc: 'Perfect for classrooms, workshops, and learning about AI hands-on.',
              },
              {
                icon: <ExternalLink className="w-6 h-6 text-teal-500" />,
                title: 'Open source',
                desc: 'Built on TensorFlow.js. The code is available for you to explore and extend.',
              },
            ].map((feature, i) => (
              <motion.div
                key={i}
                variants={itemVariants}
                className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="w-12 h-12 rounded-lg bg-gray-50 flex items-center justify-center mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-lg font-medium text-tm-dark mb-2">{feature.title}</h3>
                <p className="text-tm-gray text-sm leading-relaxed">{feature.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl sm:text-4xl font-light text-tm-dark mb-6">
              Ready to get started?
            </h2>
            <p className="text-tm-gray text-lg mb-8 max-w-2xl mx-auto">
              Choose a project type above and start teaching your machine in seconds.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <button
                onClick={() => onSelectProject('image')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-tm-blue text-white rounded-lg font-medium hover:bg-blue-600 transition-colors"
              >
                <Camera className="w-4 h-4" />
                Image Project
              </button>
              <button
                onClick={() => onSelectProject('audio')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-amber-500 text-white rounded-lg font-medium hover:bg-amber-600 transition-colors"
              >
                <Mic className="w-4 h-4" />
                Audio Project
              </button>
              <button
                onClick={() => onSelectProject('pose')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-purple-500 text-white rounded-lg font-medium hover:bg-purple-600 transition-colors"
              >
                <User className="w-4 h-4" />
                Pose Project
              </button>
              <button
                onClick={() => onSelectProject('text')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-teal-500 text-white rounded-lg font-medium hover:bg-teal-600 transition-colors"
              >
                <FileText className="w-4 h-4" />
                Text Project
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-tm-light border-t border-tm-border py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-tm-gray" />
              <span className="text-sm text-tm-gray">
                ML Master — No-code machine learning
              </span>
            </div>
            <div className="flex items-center gap-6">
              <a href="#" className="text-sm text-tm-gray hover:text-tm-dark transition-colors">
                Privacy
              </a>
              <a href="#" className="text-sm text-tm-gray hover:text-tm-dark transition-colors">
                Terms
              </a>
              <a href="#" className="text-sm text-tm-gray hover:text-tm-dark transition-colors">
                GitHub
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
