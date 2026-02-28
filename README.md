# MediaPipe Background Removal Studio

A real-time web application that uses Google's MediaPipe to remove and replace backgrounds from webcam feeds. Built with React and Vite for a smooth, modern user experience.

## ✨ Features

- **🎥 Real-time Background Removal**: Uses MediaPipe's Selfie Segmentation for instant background removal
- **🎨 Multiple Background Options**: 
  - Solid color removal (transparent)
  - Blur effect
  - Pre-designed gradients (Space, Forest, Sunset, Neon)
  - Custom image uploads
- **⚙️ Adjustable Controls**: Fine-tune edge smoothness and blur strength
- **📱 Responsive Design**: Works on desktop and mobile devices
- **🎯 Modern UI**: Clean, professional interface with smooth animations

## 🚀 Getting Started

### Prerequisites

- Node.js (version 16 or higher)
- npm or yarn
- A modern web browser with webcam support

### Installation

1. Clone the repository:
```bash
git clone https://github.com/sandip-dev07/mediapipe-background.git
cd mediapipe-background
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:5173`

### Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## 🎮 How to Use

1. **Start Camera**: Click the "START CAMERA" button to activate your webcam
2. **Choose Background**: Select from the available background options:
   - **None**: Transparent background
   - **Blur**: Blurred background effect
   - **Gradients**: Pre-designed gradient backgrounds
   - **Custom**: Upload your own image
3. **Adjust Settings**: Use the sliders to fine-tune:
   - **Edge Smooth**: Adjust the smoothness of the segmentation edges
   - **Blur Strength**: Control the intensity of the blur effect
4. **Capture**: Take a snapshot of your current feed with the "CAPTURE" button

## 🛠️ Technology Stack

- **React 18**: Modern React with hooks
- **Vite**: Fast build tool and development server
- **MediaPipe**: Google's machine learning framework for selfie segmentation
- **CSS3**: Custom CSS with modern features (CSS variables, animations)
- **JavaScript ES6+**: Modern JavaScript features

## 📁 Project Structure

```
src/
├── hooks/              # Custom React hooks
│   └── use-mediapipe.js # MediaPipe integration hook
├── App.css             # Application styles
├── App.jsx             # Main application component
├── index.css           # Global styles
└── main.jsx            # Application entry point
```

## 🎯 Key Components

### useMediaPipe Hook
Custom React hook that handles:
- MediaPipe initialization
- Camera management
- Real-time segmentation
- Background rendering

### Background System
- **Dynamic backgrounds**: Switch between different background types
- **Custom uploads**: Support for user-uploaded images
- **Gradient generation**: Create gradient backgrounds on the fly

## 🔧 Configuration

### MediaPipe Settings
The app uses MediaPipe's Selfie Segmentation model with optimized settings for real-time performance:

- Model: `SelfieSegmentation`
- Runtime: `mediapipe-runtime`
- Smooth factor: Adjustable (0-20)
- Blur strength: Adjustable (2-30)

## 🌐 Browser Support

This application requires a modern browser with support for:
- WebRTC (for camera access)
- Canvas API
- ES6+ JavaScript features
- CSS Grid and Flexbox

Supported browsers:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- [Google MediaPipe](https://mediapipe.dev/) for the amazing segmentation technology
- [React](https://reactjs.org/) for the UI framework
- [Vite](https://vitejs.dev/) for the fast development experience

## 🐛 Troubleshooting

### Camera Not Working
- Ensure you've granted camera permissions to the website
- Check if other applications are using the camera
- Try refreshing the page and granting permissions again

### Performance Issues
- Close other browser tabs to free up resources
- Ensure you're using a supported browser
- Try reducing the smooth factor and blur strength

### Background Not Applying
- Wait for the model to fully load (status should show "live")
- Try selecting a different background option
- Check browser console for any error messages

---

Built with ❤️ using React and MediaPipe
