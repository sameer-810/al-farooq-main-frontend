import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** Wide enough for the biggest picture in the app, small enough to load fast on a phone. */
const WIDTH = 900;

/**
 * Lets the user choose a photo and makes it small. Returns it as a data address, which the next save swaps for a link
 * to the uploaded photo. Null when they cancel.
 */
export async function pickPhoto(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 1 });
  if (picked.canceled) return null;
  const { uri, width } = picked.assets[0];
  const work = ImageManipulator.manipulate(uri);
  if (width > WIDTH) work.resize({ width: WIDTH });
  const image = await work.renderAsync();
  const small = await image.saveAsync({ base64: true, compress: 0.75, format: SaveFormat.JPEG });
  if (!small.base64) throw new Error('Could not read that photo.');
  return `data:image/jpeg;base64,${small.base64}`;
}
