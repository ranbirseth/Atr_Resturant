import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, Platform } from 'react-native';
import { FEATURES } from '../config/featureFlags';

type BluetoothDevice = {
  id: string;
  name: string;
  rssi?: number;
};

const PRINTER_ADDRESS_KEY = '@printer_mac_address';
const RECEIPT_WIDTH = 32;

const PAYMENT_QR_RASTER_COMMAND = 'HXYwADAAjQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHwHwDweHAHwB/geDgwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf4f8DwfHAPwB3wfBwwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAc4Y8D4fHAM4BxwfBxgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAweG4fnAMABxwXA5gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeAwAG4fnAOABwwzg/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfhwAOcd3APAB5wzgfAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH5wAOcc7A/gB/hzgeAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB5wAOcc/AzgBwBxwOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA84MfecfBxwBwB/wOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcc8Mf+cfBx4BwDjwOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeYf4YOcPA74BwDB4OAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4f44HMHA+cBwDA4OAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAugAAP4Af///wAAP/////gD/AH/AP/////////4AAAAP/////////wAAf//////4B/wAAf8Af///4AAP/////gH/AH/AP/////////4AAAAP/////////wAAf//////4B/wAAf8Af///4AAP/////gH/AH/AP/////////4AAAAP/////////wAAf//////4B/wAAf8Af///4AAP/////gH/AH/AP/////////4AAAAP/////////wAAf//////4B/wAAf8Af///4AAP/////gH/AH/AP/////////4AAAAP/////////wAAf//////4B/wAAf8Af///4AAP/////gH/AH/AP/////////4AAAAP/////////wAAf//////4B/wAAf8Af///4AAP/////gH/AH+AP/////////4AAAAP/////////wAAf//////4B/wAAf8Af///4AAP/////gH/AH+AP/////////4AAAAP/////////wAAf//////4B/wAAf+Af///4AAP/////gH/AH+AP/AAAAAAA/4AAAAP/////////wAAP//////8AZgBRAXQAAB/4A//////////AAAAP+AAAAAAA/4AAAAP8AAAAAAB/wB/wD//4A//+AAB/gD/gAA/4B//////////AAAAP+AAAAAAA/4AAAAP8AAAAAAB/wB/wD//4A///AAB/gD/gAA/4B//////////AAAAP+AAAAAAA/4AAAAP+AAAAAAB/wB/wD//8A///AAB/gD/gAA/4B//////////AAAAP+AAAAAAA/4AAAAP+AAAAAAB/4B/wD//8A///AAB/gD/gAA/4B//////////AAAAP+AAAAAAA/4AAAAP+AAAAAAB/wB/wD//8A///AAB/gD/gAA/4B//////////AAAAP+AAAAAAA/4AAAAP+AAAAAAB/wB/wD//8A///AAB/gD/gAA/4B//////////AAAAP+AAAAAAA/4AAAAP+AAAAAAB/4B/wD//8A///AAB/gD/gAA/4B//////////AAAAP+AAAAAAA/4AAAAP+AAAAAAA/4B/wD//8A///AAB/gD/gAA/4B//////////gAAAP+AAAAAAA/4AAAAP+AAAAAAA/4B/wD//4Af//gAAegAEADn/4AAAAAAH/gH//wAAP+AP///4A/4AAAAP+Af///4A/4AAAD/gAAAAB//+AAAAAH//4AAAAAAD/gH//4AAP+Af///4A/4AAAAP+Af///4A/4AAAD/gAAAAB//+AAAAAH//4AAAAAAD/gH//4AAP+Af///4A/4AAAAP+Af///4A/4AAAD/gAAAAB//+AAAAAH//4AAAAAAD/gH//4AAP+Af///4A/4AAAAP+Af///4A/4AAAD/gAAAAB//+AAAAAH//4AAAAAAD/gH//4AAP+Af///4A/4AAAAP+Af///4A/4AAAD/gAAAAB//+AAAAAH//4AAAAAAD/gH//4AAP+Af///4A/wAAAAP+Af///4A/4AAAD/gAAAAB//+AAAAAH//4AAAAAAD/gH//wAAP+Af///4A/4AAAAP+Af///4A/4AAAD/gAAAAA//+AAAAAH//4AAAAAAD/gH//wAAP+Af///4A/4AAAAP+Af///8A/4AAAD/wAAAAA//+AAAAAH//4AAAAAAD/gH//wAAP+Af///4A/4AAAAP+Af///4A/4AAAD/4AAAAAL//AgABAH//4AAP8AAAA/4AAAAAP+Af///4A/wAAAAP+AP///8A/4AAAD//8AAH/AAD/gD/gH//4AAP+AAAA/4AAAAAP8Af///4A/wAAAAP+AP///8A/4AAAD//8AAH/AAB/wD/gH//4AAP+AAAA/4AAAAAP+Af///4A/wAAAAP+AP///8A/4AAAD//8AAH/AAB/gD/gH//4AAP+AAAA/4AAAAAP8Af///4A/wAAAAP+AP///8A/4AAAB//8AAH/AAB/gD/gH//4AAP+AAAA/4AAAAAP8Af///4A/wAAAAP+AP///8A/4AAAB//8AAH/AAB/gD/gH//4AAP+AAAA/4AAAAAP8Af///4A/wAAAAH+AP///8A/4AAAB//8AAH/AAB/gD/gH//4AAP+AAAA/4AAAAAP8Af///4A/wAAAAP+AP///8A/4AAAB//8AAH/AAB/wD/gH//4AAP+AAAA/4AAAAAP8Af///4A/wAAAAH+AP///8A/4AAAB//8AAH/AAB/wD/gH//4AAP+AAAA/4AAAAAP8Af///4A/wAAAAH+AP///8A/4Aj4B//+AAH/gAE/gABAH/////wD/gD//////+AP8Af///4A/wAAAAH+AP///8A/4B//8AAH/gH///+AAAAAH/////wD/gD//////+AP8Af///4A/wAAAAH+AP///8A/4B//+AAD/gH///+AAAAAH/////wD/gD//////+AP8Af///4B/wAAAAH+AP///8A/4B//+AAD/gH///+AAAAAH/////wD/gD//////+AP8Af///4B/wAAAAH+AP///8A/4B//8AAD/gH///+AAAAAH/////wD/gD//////+AP8Af///4H/wAAAAH+AP///8A/4B//+AAD/gH///+AAAAAH/////wD/gD//////+AP8Af///4H/wAAAAH+AP///8A/4B//+AAD/gH///+AAAAAH/////wD/gD//////+Af8Af///4H/wAAAAH+AP///8A/4A//+AAD/gH///+AAAAAH/////wD/gH//////+Af8Af///4H/wAAAAH+AP///8A/4A//+AAD/gH///+AAAAAH/////wD/wH//////sAf8AAAAAAD/wAAAAH+AH///8A/4A//+AAD//zyJ/MAAAAAAB/4D//8A/8A/4AAAAAf8AAAAAAB/wAAAAH/AAAAAAA/4AAP+AAD//4AAAAAAAAAAB/4B//8Af8A/4AAAAAf8AAAAAABfwAAAAH/AAAAAAA/4AAP+AAD//4AAAAAAAAAAA/4B//8Af8A/4AAAAAf8AAAAAABfwAAAAH/AAAAAAA/4AAP+AAD//4AAAAAAAAAAA/4B//8Af8A/4AAAAAf8AAAAAAB/wAAAAH/AAAAAAA/4AAP+AAD//4AAAAAAAAAAA/4B//8Af8A/4AAAAAf8AAAAAAB/wAAAAH/AAAAAAA/4AAP+AAD//4AAAAAAAAAAA/4B//8Af8A/4AAAAAf8AAAAAAB/wAAAAH/AAAAAAAf4AAP+AAD//4AAAAAAAAAAA/4B//8Af8A/4AAAAAf8AAAAAAB/wAAAAH/AAAAAAA/4AAP+AAD//4AAAAAAAAAAA/4B//8Af8A/4AAAAAf8AAAAAAB/wAAAAH/AAAAAAAf8AAP+AAD//8AAAAAAAAAAA/4B//+Af8A/4AAAAAf+AAAAAAB/gAAAAH////v////4A////gD/rv+AN+AP8Af4A/4B/wD/gH/AP+AP+Af/////////gAAAAH/////////8A/4D/wD/gH/AP+Af8Af4A/4B/wD/gH/AP+AP+Af/////////wAAAAH/////////8A/4B/wD/gH/AP+Af8Af4A/4B/wD/gH/AH+AP+Af/////////wAAAAH/////////8A/4B/wD/gH/AP+Af8Af4A/4B/wD/gH/AH+AP+Af/////////gAAAAH/////////8A/4B/wD/gH/AP+Af8Af4A/4B/wD/gH/AH+AP+Af/////////gAAAAH/////////8A/4B/wD/gH/AP+Af8Af4A/4B/wD/gH/AP+AP+Af/////////gAAAAH/////////8A/4B/wD/gH/AP+Af8Af4A/4B/wD/gH/AH+AP+Af/////////gAAAAH/////////8A/4B/wD/gH/AP+AP8Af4A/4B/wD/gH/AH+AP+Af/////////gAAAAH/////////8A/4B/wD/gH/AP/AP+Af8A/wB/wD/gH/gP+AP+AAAAAAAAAAAAAAAAD/////////4Af/+///////AAD/wH////AAB/wAAAH///+AP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAP+Af8A///AAB/wD////AAB/wAAAH///+AP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAH+AP8Af//AAB/wD////AAB/wAAAH///+AP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAH+AP8Af//AAB/wD////AAB/wAAAH///+AP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAH+AP8Af//AAB/wD////AAB/wAAAH///+AP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAH+AP8Af//AAB/wD////AAB/wAAAH///+AP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAH+AP8Af//AAB/wD////AAB/wAAAH///+AP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAH+AP+Af//AAB/wD////AAB/wAAAH///+AP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/AP+Af//gAB/wD////gAB/gAAAH////AZ8AAAAmQAAP8AAAAAAD/AH+AP+Af8AAD//2cAf8B/4AAAD/gP//wAAAAAf//////wAAAAA/4AAP8AAAAAAD/gH/AP+Af8AAAB/wAAf8A/4AAAD/gH//4AAAAAf//////wAAAAA/4AAP8AAAAAAD/gH/AP+Af8AAAB/wAAf8A/4AAAD/gH//wAAAAAf//////wAAAAA/4AAP8AAAAAAD/gH/AP+Af8AAAB/wAAf8A/4AAAD/gH//4AAAAAf//////gAAAAA/4AAP8AAAAAAD/gH/AP+Af8AAAB/wAAf8A/4AAAD/gH//4AAAAAf//////wAAAAA/wAAP8AAAAAAD/gH/AP+Af8AAAB/wAAf8A/4AAAD/gH//wAAAAAf//////wAAAAA/wAAP8AAAAAAD/gH/AP+Af8AAAA/wAAf8A/4AAAD/gH//4AAAAAf//////gAAAAA/wAAP8AAAAAAD/gH/AP+Af8AAAB/wAAf8A/4AAAD/gH//4AAAAAf//////wAAAAA/wAAP8AAAAAAD/wH/gP+Af+AAAA/4AAf8A/4AAAD/gH//4AAAAAf/8x/+A4AfA4AAAAAP8AAAAAAAA/8B/4AAAH//4AAf//gAAAP+AP//gAB/4B/gAAAAAAP+Af///4AAAAAP8AAAAAAAAf8A/wAAAD//4AAP//gAAAP+AP//gAA/4B/gAAAAAAP+Af///4AAAAAP8AAAAAAAAf4A/wAAAD//4AAP//gAAAP+AP//gAA/4B/gAAAAAAP+Af///4AAAAAP8AAAAAAAAf8A/4AAAD//4AAP//gAAAH+AP//gAA/4B/wAAAAAAP+Af///4AAAAAP8AAAAAAAAf8A/4AAAD//4AAP//gAAAH+AP//gAA/4B/wAAAAAAP+Af///4AAAAAf8AAAAAAAAf8A/4AAAD//4AAP//gAAAH+AP//gAA/4B/wAAAAAAP+Af///4AAAAAf8AAAAAAAAf8A/4AAAD//4AAP//gAAAH+AP//gAA/4B/gAAAAAAP+Af///4AAAAAf8AAAAAAAAf8A/4AAAD//4AAP//gAAAH+AP//gAA/wB/gAAAAAAP+Af///4AAAAAf8AAAAAAAAf8A/8AAAD//8AAP//wAAAP+AP//wAA/4B/gAAAAAAAAAAH/gAA///////AAAAAAAf8A//+Af8AAP//wD//8AAH+AAD/////4AAAAAAAAAAAAAD/AAB///////AAAAAAAf8A//+AP8AAH//wD//8AAH+AAD/////wAAAAAAAAAAAAAD/AAB///////AAAAAAAf8A//+AP8AAH//wD//8AAH+AAD/////4AAAAAAAAAAAAAD/AAB///////AAAAAAAf8A//+AP8AAH//wB//8AAH+AAD/////4AAAAAAAAAAAAAD/AAB///////AAAAAAAf8A//+AP8AAH//wB//8AAH+AAD/////wAAAAAAAAAAAAAD/AAB///////AAAAAAAf8A//+AP8AAH//wB//8AAH+AAD/////wAAAAAAAAAAAAAD/AAB///////AAAAAAAf8A///AP+AAH//4B//8AAH+AAD/////wAAAAAAAAAAAAAD/AAB///////AAAAAAAf8A///AP+AAH//4B//8AAH/AAD/////wAAAAAAAAAAAAAD/AAB/+Ow/8AAAAAAAAP8Af///v/GZH//wB//+AAH/AgD////+QB+gAA3/+AP//gD/AAB/wAAf8AAAAAAAAAAAAP//wD//8AAAB/gH/AAB//8A/4AAAB/gAA///AP//gD/AAB/wAAf8AAAAAAAAAAAAH//wD//8AAAB/gD/gAB//8Af4AAAB/gAA//+AP//gH/AAB/wAAf4AAAAAAAAAAAAH//wD//8AAAB/gD/AAB//8Af4AAAB/gAA//+AP//gH/AAB/wAAf4AAAAAAAAAAAAH//wD//8AAAB/gD/AAB//8Af4AAAB/gAA//+AP//gH/AAB/wAAf4AAAAAAAAAAAAH//wD//8AAAB/gD/AAB//8Af4AAAB/gAA//+AP//gH/AAB/wAAf4AAAAAAAAAAAAH//wD//8AAAB/gD/AAB//8Af4AAAB/gAA//+AP//gH/AAB/wAAf4AAAAAAAAAAAAH//wD//8AAAB/gD/AAB//8Af4AAAB/gAA//+AP//gH/AAB/wAAf4AAAAAAAAAAAAH//4D//8AAAB/wD/gAB//8Af4AAAB/wAA//+AP//wH/gAB/wAAAAAAAAAAB/wAAAH/f////8AAP+M////4B//8Af4AAAB//////+AAAA/4A/////8AAAAAAAAAB/wAAAH/AP///8AAP+Af///4B//8Af4AAAB//////+AAAAf4A/////8AAAAAAAAAB/wAAAH/AP///8AAP+Af///4B//+Af4AAAB//////+AAAAf4A/////8AAAAAAAAAB/wAAAH/AP///8AAP+Af///4B//+Af4AAAB//////+AAAAf4A/////8AAAAAAAAAB/wAAAH/AP///8AAP+Af///4B//8Af4AAAB//////+AAAAf4A/////8AAAAAAAAAB/wAAAH/AP///8AAP+Af///4B//8Af4AAAB//////+AAAAf4A/////8AAAAAAAAAB/wAAAH/AP///8AAP+Af///4B//+Af4AAAB//////+AAAAf4A/////8AAAAAAAAAB/wAAAH/AP///8AAP+Af///4B//+Af4AAAB//////+AAAAf4A/////4AAAAAAAAAB/4AAAH/AP///8AAP/Af///4B//+Af8AAAB///////AAAAQMB////wAAfYAAAAAAB//8Af//AAAAAAAAP//gAA/4AAAH////AP+AAAAAP//wAAAH/////gAA/4AAAAAAB//+Af//AAAAAAAAP//wAA/4AAAD////AP+AAAAAH//wAAAH/////gAA/4AAAAAAB//+Af//AAAAAAAAP//wAA/4AAAD////AP+AAAAAH//wAAAH/////gAA/4AAAAAAB//+Af//AAAAAAAAP//wAA/4AAAD////AP+AAAAAH//wAAAH/////gAA/4AAAAAAA//+Af//AAAAAAAAP//wAA/4AAAD////AP+AAAAAH//wAAAH/////gAA/4AAAAAAA//+Af//AAAAAAAAP//wAA/4AAAD////AP+AAAAAH//wAAAH/////gAA/4AAAAAAA//+Af//AAAAAAAAP//wAA/4AAAD////AP+AAAAAP//wAAAH/////gAA/4AAAAAAA//+Af//AAAAAAAAP//wAA/4AAAD////AP+AAAAAP//wAAAH/////gAA/IAAAAAAA//+Af//AAAAAAAAP//4AAf4AAAD////AP/AgCAAP+AAD////AAAAAD/AP+AAAAAAAP+AAH/AP+Af8AAH///8AAAB/wD////AAD/gH/AP+AAD////AAAAAD/AH+AAAAAAAP+AAD/AP+Af8AAH///8AAAB/wD////AAD/gH/AP+AAD////AAAAAH/AH+AAAAAAAP+AAD/AP+Af8AAH///8AAAB/wD////AAD/gH/AP+AAD////AAAAAH/AH+AAAAAAAP+AAD/AH+Af8AAH///8AAAB/wD////AAD/gH/AP+AAD////AAAAAH/AH+AAAAAAAP+AAD/AP+Af8AAH///8AAAB/wD////AAD/gH/AP+AAD////AAAAAH/AP+AAAAAAAP+AAD/AH+Af8AAH///8AAAB/wD////AAD/gH/AP+AAD///+AAAAAH/AP+AAAAAAAH+AAD/AH+Af8AAH///8AAAB/wD////AAD/gH/AP+AAD///+AAAAAH/AP+AAAAAAAH+AAD/gH+Af8AAH///+AAAB/wD////AAB/gH/AP+AAD////AAAAAH/AIAAAAAAA/5wAAB3/7+Af//AH//3///4AzgAY/8B//+AAH///+AAD//4B/wD/////wAAAAAAA/4AAAAA/4AAf//AAB/wD//4AAAAAf4B//+AAH///+AAD//4B/wD/////wAAAAAAA/4AAAAA/4AAP//AAB/wD//4AAAAAf4A//+AAH///+AAD//4B/wD/////wAAAAAAA/4AAAAA/4AAP//AAB/wD//4AAAAAf4A//+AAH///+AAD//4B/wD/////wAAAAAAA/4AAAAA/4AAP//gAB/wD//4AAAAAf4B//+AAH///+AAD//4B/wD/////wAAAAAAA/4AAAAA/4AAP//gAB/wD//4AAAAAf4B//+AAH///+AAD//4B/wD/////wAAAAAAA/4AAAAA/4AAP//AAB/wD//4AAAAAf4B//+AAH///+AAD//4B/wD/////wAAAAAAA/4AAAAA/4AAP//AAB/wD//4AAAAAf4A//+AAH///+AAD//4B/wD/////wAAAAAAAf4AAAAA/8AAP//AAB/4D//4AAAAAf8A//+AAD///+AAD//4B/wAAAAB//+AAAAAAAAB//8A///AP8AAH/Af///4AAP//////wD/gAB//+AAD//4B/wAAAAA//+AAAAAAAAB//8A///AP8AAH/AP///4AAP//////wD/gAA//+AAH//4B/wAAAAA//+AAAAAAAAB//8Af//AP8AAH/AP///4AAP//////wD/gAA//+AAH//4B/wAAAAB//+AAAAAAAAB//8Af//AP8AAH/AP///4AAP//////wD/gAA//+AAH//4B/wAAAAA//8AAAAAAAAB//8Af//AP8AAH/AP///4AAP//////wD/gAA//+AAH//4B/wAAAAA//8AAAAAAAAB//8Af//AP+AAH/AP///4AAP//gB//wD/gAA//+AAH//4B/wAAAAB//8AAAAAAAAB//8Af//AP+AAH/AP///4AAP/wAAH/wD/gAA//+AAH//4B/wAAAAB//8AAAAAAAAA//+Af//AP+AAH/AP///4AAP+AAAA/wD/gAA//+AAH//4B/wAAAAB7f8AAAAAAAH/f//////AP+Adn/qP///4AAP4AAAAH4zNAAAAAAAAH//////8A///AP8AAAAAAAH/AP//gAAAP+Af///wD//4AAAAAAAAAP+AAAAAAAAAH//////8A//+AP8AAAAAAAH/AP//gAAAP+Af///wD//4AAAAAAAAAP8AAAAAAAAAH//////8A//+AP8AAAAAAAH/AP//gAAAP+Af///wD//4AAAAAAAAAP8AAAAAAAAAH//////8A//+AP8AAAAAAAH/AP//gAAAP+Af///wD//4AAAAAAAAAH8AAAAAAAAAH//////8A//+AP8AAAAAAAH/AP//gAAAP+Af///wD//4AAAAAAAAAD+AAAAAAAAAH//////8A//+AP8AAAAAAAH/AP//gAAAP+Af///wD//4AAAAAAAAAA8AAAAAAAAAH//////8A//+AP8AAAAAAAH/AP//gAAAP+Af///wD//4AAAAAAAAAAcAAAAAAAAAH//////8A//+AP8AAAAAAAH/gP//gAAAP+Af///4B//4AAAAAAAAAAOAAAAAAAAAH//77/wAA//+AAAAAAAAAf//////gH//4D//8B////gAA4AAAAAAAAP/gAA/wAAf//AAD/gAA//+AAAAAAAAAf//////gH//wD//4B////gAAwAAAAAAAAH/gAA/wAAf//AAB/gAA//+AAAAAAAAAf//////gD//wB//8A////gAAgAAAAAAAAD/gAA/wAAf//AAB/gAA//+AAAAAAAAAf//////gD//wB//8A////gAAgAAAAAAAAB/gAA/wAAf//AAB/gAA//+AAAAAAAAAf//////gD//wB//8A////gAAAAAAAAAAAA/gAB/wAAf//AAD/gAA//+AAAAAAAAAf//////gD//wB//8A////gAAAAAAAAAAAA/gAA/wAAf//AAD/gAA//+AAAAAAAAAf//////gD//4B//8A////gAAAAAAAAAAAAfgAB/wAAf//AAD/gAA//+AAAAAAAAAf//////gD//4B//8A////gAAAAAAAAAAAAfgAB/wAAf//AAD/wAA//+AAAAAAAAAf//////gD//////+n////gAAAAAAAAAAAAPyQA4f8Af//////////////8AAAAAAf8AAAB/gAA//+AAH/AP//gH4AAAAAAAAAAP/4AAP8Af//////////////8AAAAAAf8AAAB/gAA//+AAD/AP//gH4AAAAAAAAAAH/4AAP8Af//////////////8AAAAAAf8AAAB/gAA//+AAD/AP//gHwAAAAAAAAAAH/4AAP8A///////////////8AAAAAAf8AAAB/wAA//+AAD/AP//gHwAAAAAAAAAAH/4AAP8A///////////////8AAAAAAf8AAAB/wAA//+AAD/AP//gHwAAAAAAAAAAD/4AAP8Af//////////////8AAAAAAP8AAAB/wAA//+AAD/AP//gHwAAAAAAAAAAD/4AAP8Af//////////////8AAAAAAP8AAAB/wAA//+AAD/AP//gHgAAAAAAAAAAD/4AAP8A///////////////8AAAAAAP8AAAB/wAA//+AAD/AP//wHgAAAAAAAAAAB/8AAP+A//////0AP/AAAAf4AAAAAAP8A////wD/gAAAAAAAP////gAAAAAAAAAAB//+AP//////wAAAH/AAAAf8AAAAAAP8A////wD/AAAAAAAAP////gAAAAAAAAAAB//+AP//////wAAAH/AAAAf4AAAAAAP8A////wD/AAAAAAAAP////gAAAAAAAAAAB//+AP//////wAAAH/AAAAf4AAAAAAP8A////wD/AAAAAAAAH////gAAAAAAAAAAB//+AP//////wAAAH/AAAAf4AAAAAAP8A////wD/gAAAAAAAH////AAAAAAAAAAAB//+AP//////wAAAH/AAAAf4AAAAAAP8A////wD/AAAAAAAAH////gAAAAAAAAAAB///AP//////wAAAH/AAAAf4AAAAAAP8Af///wD/gAAAAAAAH////AAAAAAAAAAAB///AP//////wAAAH+AAAAf4AAAAAAP8Af///wD/gAAAAAAAH////AAAAAAAAMAAB//+AP//////wAAAH+AAAAf4AAAAAAP8Af////7//////4Af/////AAAAAAAD8AABsCQAAAAAP/Af8AAAAAP8Af4AAAAAAP8Af////8A/////8A/4B/wAAAAAAAA/8AABgAAAAAAAH+Af8AAAAAP8Af4AAAAAAP8Af////8Af////8A/4B/gAAAAAAAP/8AABgAAAAAAAH+Af8AAAAAP8Af4AAAAAAP8Af////8Af////8A/4B/gAAAAAAB//8AABgAAAAAAAH+Af8AAAAAP8Af4AAAAAAP8Af////8Af////8A/4B/gAAAAAA///8AABgAAAAAAAH+Af8AAAAAP8Af4AAAAAAP8Af////8Af////8A/4B/gAAAAAH///8AABgAAAAAAAH+Af8AAAAAP8Af4AAAAAAP+Af////8Af////8A/4B/gAAAAB////gAABgAAAAAAAH+Af8AAAAAP8Af4AAAAAAP+Af////8Af////8A/4B/gAAAAH///4AAADgAAAAAAAP+Af8AAAAAP8A/4AAAAAAP+Af////+Af////+A/4B/gAAAAH//+AAAADgAAAAAAAH7Af8AAAB3////4AAAAAAP+Af//////gP/AAH/AAB/gAAAAH//gAAAAA//+AAD/AAB//8AAAB/////4AAAAAAP+Af//////gH+AAD/AAB/wAAAAH/4AAAAAA//+AAD/AAB//8AAAB/////4AAAAAAP+Af//////gH+AAD/gAB/wAAAAH/AAAAAAA//+AAD/AAB//8AAAB/////4AAAAAAP+Af//////gH/AAD/gAB/wAAAAHwAAAAAAA//+AAD/AAB//8AAAB/////4AAAAAAP+Af//////gH/AAD/gAB/wAAAAEAAAAAAAA//+AAD/AAB//8AAAB/////4AAAAAAP+Af//////gH/AAD/gAB/wAAAAAAAAAAAAA//+AAD/AAB//8AAAB/////4AAAAAAP+Af//////gH/AAD/gAB/wAAAAAAAAAAAAA//+AAD/AAB//8AAAB/////4AAAAAAP+Af//////gH/AAD/gAB/wAAAAAAAAAAAAA//+AAD/gAB//8AAAB//xAEAAAAAAAAH/kB///+zAD//gB/AAA///+AAAAAAAAAA//4AAf////+AAAAAP//gAAAAAAAAAAAB/gAA//+AAAB/wAAAAAAf//AAAAAAAAAA//4AAf////+AAAAAP//gAAAAAAAAAAAB/gAA//+AAAB/wAAAAAAf//AAAAAAAAAB//4AAf////+AAAAAP//gAAAAAAAAAAAB/gAA//+AAAA/wAAAAAAf//AAAAAAAAAD//4AAf////+AAAAAP//gAAAAAAAAAAAB/gAA//+AAAA/wAAAAAAf//AAAAAAAAAD//4AAf////+AAAAAP//gAAAAAAAAAAAB/wAA//+AAAA/wAAAAAAf//AAAAAAAAAH//4AAf////+AAAAAP//gAAAAAAAAAAAB/wAA//+AAAA/wAAAAAAf//AAAAAAAAAP//4AAf////+AAAAAP//gAAAAAAAAAAAB/wAA//+AAAA/wAAAAAAf//AAAAAAAAAf//4AAf////+AAAAAP//wAAAAAAAAAAAA//4A///ngAA/4EAAAAAP//AAAAAAAAA///8Zv0X/AP//gH/AP+Af//AAAAAAAAAAAf8A/4D/gAA/////4B/wAAAAAAAAAAB//AP//gH/AP//gH/AP+Af//AAAAAAAAAAAf8A/4B/gAA/////4B/wAAAAAAAAAAD//AH//gD/AP//gH/AP+Af//AAAAAAAAAAAP8A/4B/gAA/////4B/wAAAMAAAAAAP//AH//gH/AP//gH/AP+Af//AAAAAAAAAAAf8A/4B/gAA/////4B/wAAAOAAAAAAP//AH//gH/AP//gH/AP+Af//AAAAAAAAAAAf8A/4B/gAA/////4B/wAAAPgAAAAAP//gH//gH/AP//gH/AP+Af//AAAAAAAAAAAf8A/4B/gAA/////4B/wAAAP4AAAAAP//AH//gH/AP//gH/AP+Af//AAAAAAAAAAAP8A/4B/gAA/////4B/wAAAP+AAAAAP//AH//gH/AP//gH/AP+Af//AAAAAAAACAAP8A/4B/gAA/////8B/wAAAP/wAADAP//gP//gD/gP//2WAAAD/gH/AAAAAAAAH///8A/4AAAH/AP//gP/Af//AP//gAB/wAA/4AAAAB/wD//4AAAD/gH/AAAAAAAAH///8A/4AAAD/AP//gH/AP//AP///4B/wAA/4AAAAA/wD//4AAAD/gH/AAAAAAAAH///8A/4AAAD/AP//gH+AP//AP///4B/wAA/4AAAAA/wD//4AAAD/gH/AAAAAAAAH///8A/4AAAD/AP//gH+AP//AP///4B/wAA/4AAAAA/wD//4AAAD/gH/AAAAAAAAH///8A/4AAAD/AP//gH/AP//AP///4B/wAA/4AAAAA/wD//4AAAD/gH/AAAAAAAAH///8A/4AAAD/AP//gH/AP//AP///4B/wAA/4AAAAA/wD//4AAAD/gH/AAAAAAAAH///8A/4AAAD/AP//gH/AP//AP///4B/wAA/4AAAAA/wD//4AAAD/gH/AAAAAAAAH///8Af4AAAD/AP//gH/AP//AP///4B/wAA/4AAAAA/wD//4AAAB/gG/AAAAAAAAH///+Af////84AD3/gCb////AAcAAAAAf8AAAAAAAAAAD//4AAAAA/4B/wAAAAAAH///+Af////8AAAD/gAB////AAAAAAAAP8AAAAAAAAAAD//4AAAAAf4B/wAAAAAAH///+Af////8AAAB/gAB////AAAAAAAAP8AAAAAAAAAAD//4AAAAAf4B/wAAAAAAH///+Af////8AAAB/gAB////AAAAAAAAP8AAAAAAAAAAD//4AAAAA/4B/wAAAAAAH///+Af////8AAAB/gAB////AAAAAAAAP8AAAAAAAAAAD//4AAAAAf4B/wAAAAAAH///+Af////8AAAB/gAB////AAAAAAAAP8AAAAAAAAAAD//4AAAAAf4B/wAAAAAAD///+Af////8AAAB/gAA////AAAAAAAAP8AAAAAAAAAAD//4AAAAA/4B/wAAAAAAD///+Af////8AAAB/gAA////AAAAAAAAP8AAAAAAAAAAD//4AAAAAf4B/gAAAAAAD//////////8AAAB/gAB////AABf/IAAN8AAAB/gH///8A//+AP8AAP+AAAAAAAAD/AAD/gAAAf8AAAB/gAA/wD/AAB//4AAAAAAAB/gH///8A///AP8AAH+AAAAAAAAD/AAB/gAAAP8AAAB/gAA/wD/AAB//4AAAAAAAB/gH///8A//+AP8AAH+AAAAAAAAD/AAB/gAAAP8AAAB/gAA/wD/AAB//4AAAAAAAB/gH///8A//+AP8AAH+AAAAAAAAD/AAB/gAAAP8AAAB/gAA/wD/AAB//4AAAAAAAB/gH///8A//+Af8AAH+AAAAAAAAD/AAB/gAAAP8AAAB/gAA/wD/AAB//4AAAAAAAB/gH///8A//+Af8AAH+AAAAAAAAD/AAB/gAAAP8AAAB/gAA/wD/AAB//4AAAAAAAB/gH///8A//+Af8AAH+AAAAAAAAD/AAB/gAAAP8AAAB/gAA/wD/AAB//4AAAAAAAB/gH///8A//+Af8AAH+AAAAAAAAD//wB//4A//8Af8B/wAB/4D/gAB//8AAAAAAAB/2n//wH/gAAAf8AAH//gAAAAAAAA/4B//8B/wAA//+Af////8A//+AAH/////AAAAf///wD/AAAAf8AAH//gAAAAAAAA/4B//8A/wAA//+Af////8A//+AAH/////AAAAf///wD/AAAAf8AAP//gAAAAAAAA/4B//8A/wAAf/+Af////8A//+AAH/////AAAAf///wD/AAAAf8AAP//gAAAAAAAA/4B//8A/wAA//+Af////8A//+AAH/////AAAAf///wD/AAAAf8AAP//gAAAAAAAA/4B//8A/wAA//+Af////8A//+AAH/////AAAAf///wD/AAAAf8AAP//gAAAAAAAA/4B//8A/wAAf/+Af////8A//+AAH/////AAAAf///wD/AAAAf8AAP//gAAAAAAAA/4B//8A/wAAf/+Af////8A//+AAH/////AAAAf///wD/gAAAf8AAP//gAAAAAAAAf8B//8A/wAA//+Af////+A///AAH/////AAAA////4H9gAAAf+DAP+AAAAAAAAAAf/+AAAAAAD//4AAf//AAD/AAD/gAAAf8AAAD//4AAf8A/4AAf//AP+AAAAAAAAAAf/+AAAAAAD//4AAf//AAD/AAB/gAAAP8AAAD//4AAP8A/4AAf//AP+AAAAAAAAAAf/+AAAAAAD//4AAf//AAD/AAB/gAAAP8AAAD//4AAP8A/4AAf//AP+AAAAAAAAAAf/+AAAAAAD//4AAf//AAD/AAB/gAAAP8AAAD//4AAP8A/4AAf//AP+AAAAAAAAAAf/+AAAAAAD//4AAf//AAD/gAB/gAAAP8AAAD//4AAP8A/4AAf//AP+AAAAAAAAAAf/+AAAAAAD//4AAf//AAD/gAB/gAAAP8AAAD//4AAP8A/4AAf//AP+AAAAAAAAAAf/+AAAAAAD//4AAf//AAD/gAB/gAAAP8AAAD//4AAf8A/4AAf//AP8AAAAAAAAAAf/+AAAAAAB//4AAf//AAD/gAB/gAAAf+AAAD//4AAP8A/4AAf/6AB0AAAAAAAAB/gAAAAD///+AAAAAAAB////gAAAAH///////+A/4AAAH//4AAf8AAAAAAAAAAAAB/gAAAAD///+AAAAAAAA////gAAAAH///////+A/4AAAD//4AAf4AAAAAAAAAAAAB/gAAAAD///+AAAAAAAA////gAAAAH///////+A/4AAAD//4AAf4AAAAAAAAAAAAB/gAAAAD///+AAAAAAAA////gAAAAH///////+Af4AAAD//wAAf4AAAAAAAAAAAAB/gAAAAD///+AAAAAAAA////gAAAAH///////+A/4AAAD//wAAf4AAAAAAAAAAAAB/gAAAAD///+AAAAAAAA////gAAAAH///////+A/4AAAD//wAAf4AAAAAAAAAAAAB/gAAAAD///+AAAAAAAA////gAAAAH///////+A/4AAAH//wAAf4AAAAAAAAAAAAB/wAAAAD///+AAAAAAAA////gAAAAH///////8A/4AAAD//4AAf8AAAAAAAAAAAAAA////wD/gP+Af/+AAD/AAAAAH//gH/AAH//wAA//+AAAAAP+AAH/AP8AAAAAAAAAAf///wD/AH+Af//AAD/AAAAAH//gH+AAD//wAA//+AAAAAP+AAH/AP8AAAAAAAAAAf///wD/AH+Af//AAD/AAAAAH//gH+AAD//wAA//+AAAAAP+AAH/AP8AAAAAAAAAAf///wD/AH+Af//AAD/AAAAAH//gH+AAD//wAA//+AAAAAP+AAH/AP8AAAAAAAAAAf///wD/AH+Af//AAD/AAAAAH//gH+AAD//wAA//+AAAAAP+AAH/AP8AAAAAAAAAAf///wD/AH+Af//AAD/AAAAAH//gH+AAD//wAA//+AAAAAP+AAH+AP8AAAAAAAAAAf///wD/AH+Af//AAD/AAAAAH//gH+AAD//wAA//+AAAAAP+AAH+AP8AAAAAAAAAAf///wD/gH+Af//AAD/AAAAAH//gH/AAD//wAA//+AAAAAP+AAH+AP8AAAAAAAAB/wH///////+Af4D//8AAP8Af4AA/4B////AAD///+Af////////+AP8AAAAAAAAB/gH///////+Af4B//8AAP8A/4AAf4B////AAD///+Af////////+AP8AAAAAAAAB/gD///////+Af4B//8AAP8A/4AAf4B////AAD///+Af////////+AP8AAAAAAAAB/gD///////+Af4B//8AAP8Af4AAf4B////AAD///+Af////////+AP8AAAAAAAAB/gD///////+Af4A//8AAP8Af4AAf4B////AAD///+Af////////+AP8AAAAAAAAB/gD///////+Af4A//8AAP8Af4AAf4B////AAD///+Af////////+Af8AAAAAAAAB/gD///////+Af4A//8AAP+A/4AAf4B////AAD///+Af////////+Af8AAAAAAAAB/gD///////+Af4A//8AAP+A/4AAf4B////AAD///+Af/////////Af8AAAAAAAAAAAAAAAAAAAj/zAAAAIA//+A/4AAAAAAf//AAAAAAAAf//AAAA/4D//8AAAAAAAAAAAAAAAAAAAB/gAAAAAA//+A/4AAAAAAf//AAAAAAAAf//AAAA/4B//8AAAAAAAAAAAAAAAAAAAB/gAAAAAA//+Af4AAAAAAf//AAAAAAAAf//AAAA/4B//8AAAAAAAAAAAAAAAAAAAB/gAAAAAA//+Af4AAAAAAf//AAAAAAAAf//AAAA/4B//8AAAAAAAAAAAAAAAAAAAB/gAAAAAA//+Af4AAAAAAf//AAAAAAAAf//AAAA/4B//8AAAAAAAAAAAAAAAAAAAB/gAAAAAA//+Af4AAAAAAf//AAAAAAAAf//AAAA/4B//8AAAAAAAAAAAAAAAAAAAB/gAAAAAA//+Af4AAAAAAf//AAAAAAAAf//AAAA/4B//8AAAAAAAAAAAAAAAAAAAB/wAAAAAA//+Af4AAAAAAf//AAAAAAAAf//AAAA/4B//8AAAAAAAAA/////////4AI/4AAP8AQAH/gP+Af/+Af//AAD//4AAf//AP8A/4B/wH/AAAAAAAA/////////4AAf4AAP8AAAD/gH+Af/+Af//AAD//4AAf//AP8A/4B/gH/AAAAAAAA/////////4AAf4AAP8AAAD/gH+Af/+Af//AAD//4AAf//AP8A/4B/gH/AAAAAAAA/////////4AAf4AAP8AAAD/gH+Af/+Af//AAD//4AAf//AP8A/4B/gH/AAAAAAAA/////////4AAf4AAP8AAAD/gH+Af/+Af//AAD//4AAf//AP8A/4B/gH/AAAAAAAA/////////4AAf4AAP8AAAD/gH+Af/+Af//AAD//4AAf//AP8A/4B/gH/AAAAAAAA/////////4AAf4AAP8AAAB/gH+Af/+Af//AAD//4AAf//AP8A/4B/gH/AAAAAAAA/////////4AAf8AAP8AAAB/gH+Af/+Af//AAD//4AAf//AP8A/4B/gH/AAAAAAAA/4AwZ8EM/4AAf//AE4A//+A/////8AAf//AP+B/4AAf//AAAA////gH/AAAAAAAA/wAAAAAAf4AAf//AAAA//+Af////4AAf//AP8A/4AAf/+AAAA////gH/AAAAAAAA/wAAAAAAf4AAf//AAAA//+Af////4AAf//AP8A/4AAf/+AAAA////gH/AAAAAAAA/wAAAAAAf4AAf//AAAA//+Af////4AAf//AP8A/4AAf/+AAAA////gH/AAAAAAAA/wAAAAAAf4AAP//AAAA//+Af////4AAf//AP8A/4AAf/+AAAA////gH/AAAAAAAA/wAAAAAAf4AAP//AAAA//+Af////4AAf//AP8A/4AAf/+AAAA////gH/AAAAAAAA/wAAAAAAf4AAP//AAAA//+Af////4AAf//AP8A/wAAf/+AAAA////gH/AAAAAAAA/wAAAAAAf4AAP//AAAA//+Af////4AAf//AP8A/4AAf//AAAA////gH/AAAAAAAA/wB///+Af4A//8B/wD/////gP///4AAIH/ABH/////gP//////4AAAH+AAAAAAAA/wD///+Af4B//8A/wD/////gH///4AAAH/AAD/////gH//////wAAAH+AAAAAAAA/wD///+Af4A//8A/wD/////gH///4AAAH/AAD/////gH//////wAAAH+AAAAAAAA/wD///+Af4A//8A/wD/////gH///4AAAH/AAD/////gH//////wAAAH+AAAAAAAA/wD///+Af4A//8A/wD/////gH///4AAAH/AAD/////gH//////wAAAH+AAAAAAAA/wD///+Af4A//8A/wD/////gH///4AAAH/AAD/////gH//////wAAAH+AAAAAAAA/wB///+Af4A//8A/wD/////gH///4AAAH/AAD/////gH//////wAAAH+AAAAAAAA/wD///+Af8A//8A/wD/////gH///8AAAH/AAD/////gH//////wAAAH+AAAAAAAA/wD///+Af8AACX/gAD/////gH////+Af8B/wD/gf+A/4AA4AB/wBv/MAAAAAAAAA/wB///+Af8AAAD/AAD/////gH////+Af8B/wD/AP+Af4AAAAA/wD//4AAAAAAAAA/wB///+Af8AAAD/AAD/////gH////+Af8A/wD/AP+Af4AAAAA/wD//4AAAAAAAAA/wB///+Af8AAAD/AAD/////gH////+Af8A/wD/AP+Af4AAAAA/wD//4AAAAAAAAA/4B///+Af8AAAD/AAD/////gH////+Af8A/wD/AP+Af4AAAAA/wD//4AAAAAAAAA/4B///+Af8AAAD/AAD/////gH////+Af8A/wD/AP+Af4AAAAA/wD//4AAAAAAAAA/4B///+AP8AAAD/AAD/////gH////+Af8A/wD/AP+Af4AAAAA/wD//4AAAAAAAAA/4B///+AP8AAAD/AAD/////gH////+Af8A/wD/AP+Af4AAAAA/wD//4AAAAAAAAA/4B///+AP8A//8AAP//gAD/gH+A//+AAH/Af///4H//4BxgAB/wD/hsAAAAAAAAA/4B///+AP8A//8AAP//gAB/gH+Af/+AAH/AP///wD//4B/gAB/wD/AH+AAAAAAAA/4B///+AP8A//8AAP//gAB/gH+Af/+AAH/AP///wD//4B/gAB/wD/AH+AAAAAAAAf4B///+AP8A//8AAP//gAB/gH+Af/+AAH/AP///wD//4B/gAA/wD/AH+AAAAAAAAf4B///+AP8A//8AAP//gAB/gH+Af/+AAH/AP///wD//4B/gAA/wD/AH+AAAAAAAAf4B///+AP8A//8AAP//gAB/gH+Af/+AAH/AP///wD//4B/gAB/wD/AP+AAAAAAAAf4B////AP8A//8AAP//gAB/gH+Af/+AAH/AP///wD//4B/gAB/wD/AP+AAAAAAAAf4B///+AP8A//8AAP//gAB/gH+Af/+AAH/AP///4D//4B/gAB/wD/AP+AAAAAAAAf4A/s/AAP8AQAH///+A/4B/gAAAf8AAAH//wAB//+I/4B/3oAnYH9vNwAAAAAAAAf4AAAAAAP8AAAD///+Af4B/gAAAf4AAAH//wAA//+A/4B//4AAP8A/4AAAAgAAAAf4AAAAAAP8AAAD///+Af4B/gAAAf4AAAH//wAA//8A/4B//4AAP8A/wAAAEAAAAAf4AAAAAAP8AAAD///+Af4B/gAAAf4AAAH//wAA//8A/4B//4AAP8A/wAAAEAAAAAf4AAAAAAP8AAAD///+Af4B/gAAAf4AAAH//wAA//8A/4B//4AAP8A/wAAAKAAAAAf4AAAAAAP8AAAD///+Af4B/gAAAf4AAAH//wAA//8A/4B//4AAP8A/wAAAKAAAAAf4AAAAAAP8AAAD///+Af4B/gAAAf4AAAH//wAA//8A/4B//4AAP8A/wAAALAAAAAf4AAAAAAP8AAAD///+Af4B/gAAAf8AAAH//wAA//8A/4B//4AAP8A/wAAABAAAAAf////////8A/wD/////////////wH///8B//////8AAP+C/4AAMIA/+QAABAAAAAf////////8A/wD/////////////gH///8B//////8AAP+Af4AAAAA//+AAIgAAAAf////////8A/wD/////////////gH///8A//////8AAH+Af4AAAAA//8AAIgAAAAf////////8A/wD/////////////gH///8B//////8AAP+Af4AAAAA//8AAIAAAAAf////////8A/wD/////////////gH///8B//////8AAP+Af4AAAAA//8AAEAAAAAf////////8A/wD/////////////gH///8B//////8AAP+Af4AAAAA//8AAAAAAAAf////////8A/wD/////////////gH///8B//////8AAP+Af4AAAAA//8AADAAAAAf////////8A/wB/////////////gH///8A//////8AAP+Af4AAAAA//8AAOAAAAAPwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA5/sAAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwZ/MCP4GCYMcfx4/B4gBCDHkGE+ODg4ODAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwZDMCIYGDcM2YDchjcgDGDPmOF+fH58fHwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwZBMCYMmDeNjYCMgyMgPGDMGONgRsbGRMYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwZBMCIEmCaNjYGEgSEgLCDPGLNgBMDGRMYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwZ/MCIEGDbNjPmEgWEgBD/PibJ8HPzGfMYAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAQZ+MCYEGDZs/fmEgWEgBDDIzRJGHsZufO4AAAAAAAAAAAAAAAAAAMgAAAAAAAAAAQZAMCIMGDY8fYGEgWEgBGDATR4CBsZ+xn4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQRAMCIIGCY8DYCMgyMgBGDAxx4CBsYGxgYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAdxAMCP4jGYc2YDMzjMwBGDYxxzGxsbExsQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPhAACPgj8IM8YB4/B4/BCDPhgx8fHx8fHwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQEBAQODAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

function numberValue(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function receiptAmount(value: number): string {
  return `Rs.${value.toFixed(2)}`;
}

function itemName(item: Record<string, unknown>): string {
  const product = item.item as Record<string, unknown> | undefined;
  const nestedProduct = item.product as Record<string, unknown> | undefined;
  const value = item.name ?? item.title ?? product?.name ?? nestedProduct?.name;
  return typeof value === 'string' && value.trim() ? value.trim() : 'Item';
}

class ThermalPrinterService {
  private connectedAddress: string | null = null;

  private async sendRasterInChunks(
    base64String: string,
    chunkSize: number = 400,
  ): Promise<boolean> {
    if (!FEATURES.PRINTER_ENABLED) {
      return false;
    }
    const RNBluetoothClassicPrinter = require('rn-bluetooth-classic-printer').default;

    const rawBytes = atob(base64String);
    for (let i = 0; i < rawBytes.length; i += chunkSize) {
      const chunkBase64 = btoa(rawBytes.slice(i, i + chunkSize));
      const sent = await RNBluetoothClassicPrinter.printRaw(chunkBase64);
      if (!sent) {
        console.error('The printer rejected a payment QR raster chunk.');
        return false;
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 20));
    }
    return true;
  }

  async requestPermissions(): Promise<boolean> {
    if (!FEATURES.PRINTER_ENABLED) {
      return false;
    }
    require('rn-bluetooth-classic-printer');

    if (Platform.OS !== 'android') {
      return false;
    }

    if (Number(Platform.Version) < 31) {
      return true;
    }

    try {
      const permissions = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]);
      return (
        permissions[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.GRANTED &&
        permissions[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.GRANTED
      );
    } catch (error) {
      console.error('Could not request Bluetooth permissions:', error);
      return false;
    }
  }

  async ensureBluetoothEnabled(): Promise<boolean> {
    if (!FEATURES.PRINTER_ENABLED) {
      return false;
    }
    const RNBluetoothClassicPrinter = require('rn-bluetooth-classic-printer').default;

    if (Platform.OS !== 'android') {
      return false;
    }

    try {
      if (RNBluetoothClassicPrinter.isBluetoothEnabled()) {
        return true;
      }
      return await RNBluetoothClassicPrinter.requestEnableBluetooth();
    } catch (error) {
      console.error('Could not enable Bluetooth:', error);
      return false;
    }
  }

  async getPairedPrinters(): Promise<BluetoothDevice[]> {
    if (!FEATURES.PRINTER_ENABLED) {
      return [];
    }
    const RNBluetoothClassicPrinter: {
      getPairedDevices(): Promise<BluetoothDevice[]>;
    } = require('rn-bluetooth-classic-printer').default;

    try {
      const devices = await RNBluetoothClassicPrinter.getPairedDevices();
      return devices.filter((device) => {
        const name = device.name?.toLowerCase() ?? '';
        return name.includes('printer') || name.includes('atpos');
      });
    } catch (error) {
      console.error('Could not load paired Bluetooth devices:', error);
      return [];
    }
  }

  async connect(address: string): Promise<boolean> {
    if (!FEATURES.PRINTER_ENABLED) {
      return false;
    }
    const RNBluetoothClassicPrinter = require('rn-bluetooth-classic-printer').default;

    if (!address.trim() || !(await this.requestPermissions())) {
      return false;
    }
    if (!(await this.ensureBluetoothEnabled())) {
      return false;
    }

    try {
      const connected = await RNBluetoothClassicPrinter.connectDevice(address);
      if (!connected) {
        return false;
      }
      this.connectedAddress = address;
      await AsyncStorage.setItem(PRINTER_ADDRESS_KEY, address);
      return true;
    } catch (error) {
      console.error('Could not connect to the Bluetooth printer:', error);
      return false;
    }
  }

  async getSavedPrinterAddress(): Promise<string | null> {
    if (!FEATURES.PRINTER_ENABLED) {
      return null;
    }
    require('rn-bluetooth-classic-printer');

    return AsyncStorage.getItem(PRINTER_ADDRESS_KEY);
  }

  async autoConnect(): Promise<boolean> {
    if (!FEATURES.PRINTER_ENABLED) {
      return false;
    }
    const RNBluetoothClassicPrinter = require('rn-bluetooth-classic-printer').default;

    try {
      const connectedDevice = RNBluetoothClassicPrinter.getConnectedDevice();
      if (connectedDevice?.id) {
        this.connectedAddress = connectedDevice.id;
        return true;
      }

      const address = this.connectedAddress ?? (await this.getSavedPrinterAddress());
      return address ? this.connect(address) : false;
    } catch (error) {
      console.error('Could not reconnect to the saved Bluetooth printer:', error);
      return false;
    }
  }

  async printReceipt(billData: unknown): Promise<boolean> {
    if (!FEATURES.PRINTER_ENABLED) {
      console.log('[PRINTER DISABLED] printReceipt skipped', billData);
      return false;
    }
    const { default: RNBluetoothClassicPrinter, EscPos } =
      require('rn-bluetooth-classic-printer');

    if (!(await this.autoConnect())) {
      return false;
    }

    try {
      const bill =
        billData && typeof billData === 'object'
          ? (billData as Record<string, unknown>)
          : {};
      const lines = Array.isArray(bill.lines)
        ? bill.lines
        : Array.isArray(bill.items)
          ? bill.items
          : [];
      const total = numberValue(bill.grandTotal ?? bill.totalAmount ?? bill.total);
      const commands: string[] = [
        EscPos.INIT,
        EscPos.textCenter(
          `${String(bill.restaurantName || 'GOLA RESTAURANT').slice(0, RECEIPT_WIDTH)}\n`,
        ),
        EscPos.textCenter('BILL\n'),
        EscPos.horizontalLine(),
        EscPos.textLeft(`Bill No: ${bill.billNumber || bill._id || 'N/A'}\n`),
        EscPos.textLeft(
          `Date: ${new Date(String(bill.createdAt || Date.now())).toLocaleString()}\n`,
        ),
        EscPos.horizontalLine(),
      ];

      lines.forEach((value: unknown) => {
        const item =
          value && typeof value === 'object'
            ? (value as Record<string, unknown>)
            : {};
        const quantity = numberValue(item.quantity ?? item.qty, 1);
        const price = numberValue(item.price ?? item.unitPrice);
        const lineTotal = numberValue(item.total ?? item.lineTotal, price * quantity);
        commands.push(
          EscPos.textLeft(`${itemName(item).slice(0, RECEIPT_WIDTH)}\n`),
          EscPos.printJustify(
            `${quantity} x ${receiptAmount(price)}`,
            receiptAmount(lineTotal),
            1,
            RECEIPT_WIDTH,
          ),
        );
      });

      commands.push(EscPos.horizontalLine());
      if (numberValue(bill.discount) > 0) {
        commands.push(
          EscPos.printJustify(
            'Discount',
            receiptAmount(numberValue(bill.discount)),
            1,
            RECEIPT_WIDTH,
          ),
        );
      }
      commands.push(
        EscPos.setAlign(EscPos.Align.RIGHT),
        EscPos.BOLD_ON,
        EscPos.text(`TOTAL: ${receiptAmount(total)}\n`),
        EscPos.BOLD_OFF,
      );
      if (bill.amountPaid != null) {
        commands.push(
          EscPos.textLeft(`Paid: ${receiptAmount(numberValue(bill.amountPaid))}\n`),
        );
      }
      if (bill.balanceDue != null) {
        commands.push(
          EscPos.textLeft(`Balance Due: ${receiptAmount(numberValue(bill.balanceDue))}\n`),
        );
      }
      const receiptSent = await RNBluetoothClassicPrinter.printRaw(
        EscPos.combineCommands(...commands),
      );
      if (!receiptSent) {
        return false;
      }

      const qrCommand = EscPos.combineCommands(
        EscPos.setAlign(EscPos.Align.CENTER),
        PAYMENT_QR_RASTER_COMMAND,
      );
      if (!(await this.sendRasterInChunks(qrCommand))) {
        return false;
      }

      return await RNBluetoothClassicPrinter.printRaw(
        EscPos.combineCommands(
          EscPos.textCenter('\nThank you for dining with us!\n'),
          EscPos.newLine(3),
          EscPos.cut(),
        ),
      );
    } catch (error) {
      console.error('Could not print the bill receipt:', error);
      return false;
    }
  }

  async printTestReceipt(): Promise<boolean> {
    if (!FEATURES.PRINTER_ENABLED) {
      console.log('[PRINTER DISABLED] printTestReceipt skipped');
      return false;
    }
    const { default: RNBluetoothClassicPrinter, EscPos } =
      require('rn-bluetooth-classic-printer');

    if (!(await this.autoConnect())) {
      return false;
    }

    try {
      const testReceipt = EscPos.combineCommands(
        EscPos.INIT,
        EscPos.textCenter('GOLA RESTAURANT\n'),
        EscPos.horizontalLine(),
        EscPos.textCenter('PRINTER TEST\n'),
        EscPos.textCenter('Bluetooth connected.\n'),
        EscPos.newLine(3),
        EscPos.cut(),
      );
      return await RNBluetoothClassicPrinter.printRaw(testReceipt);
    } catch (error) {
      console.error('Could not print the test receipt:', error);
      return false;
    }
  }
}

export default new ThermalPrinterService();
