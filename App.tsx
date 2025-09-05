import React, { useState, useCallback } from 'react';
import { generateFigurineScene } from './services/geminiService';
import { UploadIcon, PhotoIcon, SparklesIcon, DownloadIcon } from './components/Icons';

// Helper: Spinner Component
const Spinner: React.FC = () => (
  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
  </svg>
);

// Helper: Image Preview Component
interface ImagePreviewProps {
  file: File;
}
const ImagePreview: React.FC<ImagePreviewProps> = ({ file }) => (
    <div className="mt-4 relative group">
        <img src={URL.createObjectURL(file)} alt="Figurine preview" className="w-full max-w-sm mx-auto rounded-lg shadow-lg object-contain" />
        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-lg">
            <p className="text-white text-lg font-semibold">{file.name}</p>
        </div>
    </div>
);


const App: React.FC = () => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [height, setHeight] = useState<string>('21');
  const [generatedImages, setGeneratedImages] = useState<{ angle: string; src: string; }[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
       if (!file.type.startsWith('image/')) {
        setError('Please upload a valid image file (e.g., PNG, JPG, WEBP).');
        return;
      }
      setError(null);
      setImageFile(file);
      setGeneratedImages(null);
    }
  };

  const fileToBase64 = (file: File): Promise<{base64: string, mimeType: string}> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(',')[1];
        resolve({ base64, mimeType: file.type });
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleGenerate = useCallback(async () => {
    if (!imageFile || !height) {
      setError('Please upload an image and specify the height.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setGeneratedImages(null);

    try {
      const { base64, mimeType } = await fileToBase64(imageFile);
      const results = await generateFigurineScene(base64, mimeType, height);
      
      const formattedImages = results.map(result => ({
        angle: result.angle,
        src: `data:image/png;base64,${result.image}`
      }));

      setGeneratedImages(formattedImages);

    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  }, [imageFile, height]);

  const handleDownloadAll = useCallback(() => {
    if (!generatedImages) return;

    generatedImages.forEach(image => {
      const link = document.createElement('a');
      link.href = image.src;
      const fileName = `figurine-${image.angle.toLowerCase().replace(/\s+/g, '-')}.png`;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  }, [generatedImages]);

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 font-sans flex flex-col items-center p-4 sm:p-8">
      <div className="w-full max-w-6xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-2 flex items-center justify-center gap-3">
            <SparklesIcon />
            Figurine Scene Generator
          </h1>
          <p className="text-lg text-gray-400">Create realistic product shots for your figurines.</p>
        </header>

        <main className="bg-gray-800/50 rounded-2xl shadow-2xl p-6 sm:p-8 backdrop-blur-sm border border-gray-700">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* Input Section */}
            <div className="lg:col-span-2 flex flex-col space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">1. Upload Figurine Image</label>
                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-600 border-dashed rounded-md hover:border-indigo-500 transition-colors">
                  <div className="space-y-1 text-center">
                    <PhotoIcon />
                    <div className="flex text-sm text-gray-400">
                      <label htmlFor="file-upload" className="relative cursor-pointer bg-gray-800 rounded-md font-medium text-indigo-400 hover:text-indigo-300 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-gray-900 focus-within:ring-indigo-500 p-1">
                        <span>Upload a file</span>
                        <input id="file-upload" name="file-upload" type="file" className="sr-only" onChange={handleFileChange} accept="image/*" />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
                  </div>
                </div>
                 {imageFile && <ImagePreview file={imageFile} />}
              </div>

              <div>
                <label htmlFor="height" className="block text-sm font-medium text-gray-300 mb-2">2. Enter Figurine Height (CM)</label>
                <input
                  type="number"
                  name="height"
                  id="height"
                  className="bg-gray-900 border border-gray-600 text-white text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block w-full p-2.5 placeholder-gray-500"
                  placeholder="e.g., 21"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                />
              </div>
              
              <button
                onClick={handleGenerate}
                disabled={isLoading || !imageFile || !height}
                className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-indigo-500 transition-all duration-300 transform hover:scale-105"
              >
                {isLoading ? <><Spinner /> Generating...</> : <><UploadIcon /> Generate Scenes</>}
              </button>

              {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
            </div>

            {/* Output Section */}
            <div className="lg:col-span-3 flex flex-col items-center justify-center bg-gray-900/50 p-6 rounded-lg border border-gray-700 min-h-[300px]">
              {isLoading && (
                <div className="text-center">
                  <Spinner />
                  <p className="mt-2 text-gray-400">Generating your scenes...</p>
                  <p className="text-xs text-gray-500">This might take a few moments.</p>
                </div>
              )}

              {!isLoading && !generatedImages && (
                 <div className="text-center text-gray-500">
                    <SparklesIcon />
                    <p>Your generated scenes will appear here</p>
                </div>
              )}
              
              {generatedImages && (
                <div className="w-full flex flex-col h-full">
                  <h3 className="text-lg font-semibold text-white text-center mb-4">Generated Scenes</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-grow">
                    {generatedImages.map((image, index) => (
                      <div key={index} className="bg-gray-800 p-2 rounded-lg shadow-lg group transform hover:scale-105 transition-transform duration-300">
                        <img src={image.src} alt={`Generated scene - ${image.angle}`} className="rounded-md w-full aspect-square object-cover" />
                        <p className="text-center text-sm text-gray-300 mt-2 font-medium group-hover:text-indigo-400 transition-colors">{image.angle}</p>
                      </div>
                    ))}
                  </div>
                   <button
                    onClick={handleDownloadAll}
                    className="w-full mt-6 flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-indigo-500 transition-all duration-300 transform hover:scale-105"
                  >
                    <DownloadIcon />
                    Download All Images
                  </button>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
