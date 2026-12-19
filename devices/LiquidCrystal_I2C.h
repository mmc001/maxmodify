#pragma once
#include <Arduino.h>
#include <Wire.h>

// PCF8574 backpack: P0=RS, P2=E, P3=backlight, P4..7=data.
class LiquidCrystal_I2C : public Print {
  uint8_t address, light=0;
  void send(uint8_t value) {
    Wire.beginTransmission(address);
    Wire.write(uint8_t(value | light));
    Wire.endTransmission();
  }
  void nibble(uint8_t data) {
    send(data | 4);
    send(data);
  }
  void transfer(uint8_t value, uint8_t rs) {
    nibble((value & 0xf0) | rs);
    nibble((value << 4) | rs);
  }
public:
  LiquidCrystal_I2C(uint8_t addr, uint8_t=16, uint8_t=2):address(addr){}
  void command(uint8_t value){ transfer(value,0); }
  void begin(uint8_t=16,uint8_t=2,uint8_t=0){
    Wire.begin();
    delay(50);
    for(int i=0;i<3;i++){nibble(0x30);delay(5);}
    nibble(0x20);command(0x28);display();clear();command(6);
  }
  void init(){begin();}
  void clear(){command(1);delay(2);}
  void home(){command(2);delay(2);}
  void setCursor(uint8_t col,uint8_t row){command(128 | (row ? 64 : 0) | col);}
  void display(){command(12);}
  void noDisplay(){command(8);}
  void backlight(){light=8;send(0);}
  void noBacklight(){light=0;send(0);}
  void setBacklight(uint8_t on){if(on)backlight();else noBacklight();}
  void scrollDisplayLeft(){command(24);}
  void scrollDisplayRight(){command(28);}
  using Print::write;
  size_t write(uint8_t ch) override { transfer(ch,1);return 1; }
};
