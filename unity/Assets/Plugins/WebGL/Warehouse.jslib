mergeInto(LibraryManager.library, {
  WarehouseLocked: function() {
    return document.pointerLockElement === Module.canvas ? 1 : 0;
  },
  WarehouseHUD: function(x,y,z,speed,passed,seconds,view,locked,yaw,pitch,hits) {
    if (typeof window !== 'undefined' && window.warehouseHUD)
      window.warehouseHUD(x,y,z,speed,passed,seconds,view,locked,yaw,pitch,hits);
  }
});
