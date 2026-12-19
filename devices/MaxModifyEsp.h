#pragma once
// Arduino API adapter for the ESP32 DevKit wiring view. Runs on the AVR simulator.
#include <Arduino.h>
#include <Wire.h>
#include <Servo.h>
#include <DHT_U.h>
#include <Ultrasonic.h>
#include <LiquidCrystal_I2C.h>
#include "/w/pinmap.h"
#undef LED_BUILTIN
#define LED_BUILTIN 2
static const uint8_t D2=2, D4=4, D5=5, D12=12, D13=13, D14=14, D15=15, D18=18, D19=19, D21=21, D22=22, D23=23, D25=25, D26=26, D27=27, D32=32, D33=33, D34=34, D35=35, VP=36, VN=39;
inline uint8_t mmPin(int pin){ return pin>=0 && pin<40 ? mmPins[pin] : 255; }
inline void mmMode(int pin,uint8_t mode){
 if(mmPin(pin)<20)pinMode(mmPin(pin),pin>=34?INPUT:mode);
}
inline void mmWrite(int pin,uint8_t value){
 if(pin<34 && mmPin(pin)<20)digitalWrite(mmPin(pin),value);
}
inline int mmRead(int pin){ return mmPin(pin)<20 ? digitalRead(mmPin(pin)):LOW; }
inline int mmAnalog(int pin){return mmPin(pin)>=14 && mmPin(pin)<20 ? analogRead(mmPin(pin))*4095L/1023 : 0;}
inline void mmPWM(int pin,int value){if(pin<34&&mmPin(pin)<20)analogWrite(mmPin(pin),value);}
inline unsigned long mmPulse(int pin,int state,unsigned long timeout=1000000UL){
 return mmPin(pin)<20 ? pulseIn(mmPin(pin),state,timeout):0;
}
class MMDHT : public DHT {
public: MMDHT(int pin,int type,int count=6):DHT(mmPin(pin),type,count){}
};
class MMUnified : public DHT_Unified {
public: MMUnified(int pin,int type,int count=6):DHT_Unified(mmPin(pin),type,count){}
};
class MMServo : public Servo {
public:
 void setPeriodHertz(int){}
 int attach(int pin,int lo=544,int hi=2400){return pin<34&&mmPin(pin)<20?Servo::attach(mmPin(pin),lo,hi):INVALID_SERVO;}
};
class MMUltrasonic : public Ultrasonic {
public: MMUltrasonic(int trig,int echo,unsigned long limit=30000UL):Ultrasonic(mmPin(trig),mmPin(echo),limit){}
};
struct MMWire {
  bool begin(int sda=21,int scl=22,unsigned long hz=100000){
    if(sda!=21||scl!=22)return false;
    Wire.begin();Wire.setClock(hz);return true;
  }
  void beginTransmission(uint8_t addr){Wire.beginTransmission(addr);}
  size_t write(uint8_t data){return Wire.write(data);}
  uint8_t endTransmission(bool stop=true){return Wire.endTransmission(stop);}
};
static MMWire mmWire;
#define Wire mmWire
#define DHT MMDHT
#define DHT_Unified MMUnified
#define Servo MMServo
#define Ultrasonic MMUltrasonic
#define pinMode mmMode
#define digitalRead mmRead
#define digitalWrite mmWrite
#define analogRead mmAnalog
#define analogWrite mmPWM
#define pulseIn mmPulse
#define pulseInLong mmPulse
